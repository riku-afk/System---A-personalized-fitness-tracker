import { Stack, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import {
  AccessibilityInfo,
  ScrollView,
  StyleSheet,
  View,
  type LayoutChangeEvent,
} from 'react-native';

import {
  Button,
  Card,
  ConfirmDialog,
  LoadingCard,
  Screen,
  ScreenHeader,
  Text,
} from '@/components/ui';
import { MetricStrip } from '@/components/ui/DataCard';
import { ScreenScrollContext, useScrollKeeper } from '@/components/ui/Screen';
import { ExerciseEditorModal } from '@/features/plan/components/ExerciseEditorModal';
import { ExercisePickerModal } from '@/features/plan/components/ExercisePickerModal';
import { blankExercise, exerciseFromLibrary } from '@/features/plan/exercises';
import { pendingSession, useOutboxStore } from '@/features/sync/outbox';
import { syncPendingWorkouts } from '@/features/sync/syncWorkouts';
import { CompletedExercises } from '@/features/sessions/components/CompletedExercises';
import { ExerciseCard } from '@/features/sessions/components/ExerciseCard';
import { RestTimerBar } from '@/features/sessions/components/RestTimerBar';
import {
  addExercises,
  addSet,
  adjustRest,
  buildSessionContent,
  formatClock,
  formatVolume,
  liveTotals,
  removeSet,
  restRemainingSeconds,
  setCompleted,
  setSkipped,
  skipRest,
  toggleSetDone,
  updateSet,
} from '@/features/sessions/logic';
import { WORKOUTS_HREF } from '@/lib/routes';
import { MAX_SESSION_EXERCISES } from '@/lib/schemas';
import { LOAD_MORE_DISTANCE, useInfiniteList, type ScrollEvent } from '@/lib/useInfiniteList';
import { useNow } from '@/lib/useNow';
import { showError, showInfo } from '@/lib/toast';
import { useAuthStore } from '@/store/auth';
import { useRewardStore } from '@/store/reward';
import { selectActiveSession, useSessionHydrated, useSessionStore } from '@/store/session';
import { useSessionsStore } from '@/store/sessions';
import { spacing } from '@/theme';

type Dialog = 'finish' | 'discard' | null;

/** Exercises revealed at a time: each card is tall, so a long workout loads as you scroll. */
const EXERCISES_PER_BATCH = 4;

export default function WorkoutSessionScreen() {
  const router = useRouter();
  const uid = useAuthStore((s) => s.user?.uid);
  const hydrated = useSessionHydrated();
  const session = useSessionStore(selectActiveSession(uid));
  const update = useSessionStore((s) => s.update);
  const clear = useSessionStore((s) => s.clear);
  const now = useNow();

  const [dialog, setDialog] = useState<Dialog>(null);
  const [saving, setSaving] = useState(false);
  const [picking, setPicking] = useState(false);
  const [custom, setCustom] = useState<ReturnType<typeof blankExercise> | null>(null);
  const { ref: scrollRef, api: scrollApi, scrollProps } = useScrollKeeper();
  const toDo = (session?.exercises ?? []).filter((e) => !e.completed);
  const completed = (session?.exercises ?? []).filter((e) => e.completed);
  const list = useInfiniteList(toDo, EXERCISES_PER_BATCH);
  const viewportHeight = useRef(0);

  if (!hydrated) {
    return (
      <Screen>
        <LoadingCard label="Loading your workout" lines={4} />
      </Screen>
    );
  }

  if (!session || !uid) {
    return (
      <Screen>
        <Stack.Screen options={{ title: 'Workout' }} />
        <Card>
          <Text variant="heading">No workout in progress</Text>
          <Text color="textSecondary">Start one from the Workouts tab.</Text>
          <Button title="Back to workouts" onPress={() => router.replace(WORKOUTS_HREF)} />
        </Card>
      </Screen>
    );
  }

  const totals = liveTotals(session);
  const remaining = restRemainingSeconds(session, now);
  const resting = session.restEndsAt !== null;
  const elapsed = (now - session.startedAt) / 1000;

  const finish = async () => {
    setSaving(true);
    try {
      if (!buildSessionContent(session)) {
        setDialog(null);
        showError('Nothing to save', 'Tick off at least one set first.');
        return;
      }
      // The workout goes into the outbox first. From here it stays on this device until
      // Firestore has confirmed it, whatever happens to the connection or the app.
      const job = {
        id: session.id,
        uid,
        session,
        finishedAt: Date.now(),
      };
      useOutboxStore.getState().enqueue(job);
      const waiting = pendingSession({ ...job, attempts: 0, lastError: null, nextAttemptAt: 0 });
      if (waiting) useSessionsStore.getState().addPending(waiting);

      // Try right away: with a connection this takes a moment and the reward shows as before.
      // Without one, the workout stays queued and syncs by itself later.
      const { synced } = await syncPendingWorkouts(uid, { force: true });
      const done = synced.find((s) => s.job.id === session.id);
      if (done) {
        useRewardStore.getState().show(done.reward);
        AccessibilityInfo.announceForAccessibility('Workout saved');
      } else {
        showInfo('Workout saved on this device', 'It will sync when you are back online.');
        AccessibilityInfo.announceForAccessibility(
          'Workout saved on this device. It will sync later.',
        );
      }
      // Leave first, so this screen never flashes its empty state.
      router.replace({
        pathname: '/workouts/history/[id]',
        params: { id: session.id, finished: '1' },
      });
      clear();
    } catch {
      setDialog(null);
      showError('Workout not saved', 'Your workout is still on this device. Try saving again.');
    } finally {
      setSaving(false);
    }
  };

  const discard = () => {
    router.replace(WORKOUTS_HREF);
    clear();
  };

  return (
    <Screen scroll={false}>
      <Stack.Screen options={{ title: session.title }} />

      <View style={styles.header}>
        <ScreenHeader eyebrow="Workout in progress" title={session.title} />
        <MetricStrip
          items={[
            { label: 'Elapsed', value: formatClock(elapsed) },
            { label: 'Sets', value: String(totals.totalSets) },
            { label: 'Volume', value: formatVolume(totals.totalVolume) },
          ]}
        />
      </View>

      <ScreenScrollContext.Provider value={scrollApi}>
        <ScrollView
          ref={scrollRef}
          testID="session-scroll"
          style={styles.flex}
          contentContainerStyle={styles.list}
          keyboardShouldPersistTaps="handled"
          {...scrollProps}
          onLayout={(event: LayoutChangeEvent) => {
            viewportHeight.current = event.nativeEvent.layout.height;
          }}
          onScroll={(event: ScrollEvent) => {
            scrollProps.onScroll(event);
            if (list.isNearEnd(event.nativeEvent)) list.loadMore();
          }}
          onContentSizeChange={(_width, height) => {
            scrollProps.onContentSizeChange();
            // Too short to scroll yet: keep loading until the screen is full.
            if (height < viewportHeight.current + LOAD_MORE_DISTANCE) list.loadMore();
          }}
        >
          {session.exercises.length === 0 ? (
            <Card>
              <Text variant="heading">Empty workout</Text>
              <Text color="textSecondary">Add an exercise to start logging sets.</Text>
            </Card>
          ) : null}

          {toDo.length === 0 && session.exercises.length > 0 ? (
            <Card accessibilityLiveRegion="polite">
              <Text variant="heading">All exercises completed</Text>
              <Text color="textSecondary">
                Add another exercise, or complete your workout below.
              </Text>
            </Card>
          ) : null}

          {list.visible.map((exercise) => (
            <ExerciseCard
              key={exercise.key}
              exercise={exercise}
              position={session.exercises.indexOf(exercise) + 1}
              count={session.exercises.length}
              onChangeSet={(index, patch) =>
                update((s) => updateSet(s, exercise.key, index, patch))
              }
              onToggleSet={(index) =>
                update((s) => toggleSetDone(s, exercise.key, index, Date.now()))
              }
              onAddSet={() => update((s) => addSet(s, exercise.key))}
              onRemoveSet={(index) => update((s) => removeSet(s, exercise.key, index))}
              onToggleSkip={() => update((s) => setSkipped(s, exercise.key, !exercise.skipped))}
              onComplete={() => update((s) => setCompleted(s, exercise.key, true))}
            />
          ))}

          <CompletedExercises
            exercises={completed}
            onReopen={(key) => update((s) => setCompleted(s, key, false))}
          />

          <Button title="Add exercise" variant="secondary" onPress={() => setPicking(true)} />
          <Button
            title="Complete workout"
            variant={toDo.length === 0 && totals.totalSets > 0 ? 'primary' : 'secondary'}
            onPress={() => setDialog('finish')}
            disabled={totals.totalSets === 0}
            accessibilityHint={totals.totalSets === 0 ? 'Tick at least one set first' : undefined}
          />
          <Button title="Discard workout" variant="ghost" onPress={() => setDialog('discard')} />
        </ScrollView>
      </ScreenScrollContext.Provider>

      {resting ? (
        <RestTimerBar
          remaining={remaining}
          onAdjust={(delta) => update((s) => adjustRest(s, delta, Date.now()))}
          onDismiss={() => update(skipRest)}
        />
      ) : null}

      <ExercisePickerModal
        visible={picking}
        onClose={() => setPicking(false)}
        limit={MAX_SESSION_EXERCISES - session.exercises.length}
        onAdd={(entries) => {
          update((s) => addExercises(s, entries.map(exerciseFromLibrary)));
          setPicking(false);
        }}
        onCustom={() => {
          setPicking(false);
          setCustom(blankExercise());
        }}
      />

      {custom ? (
        <ExerciseEditorModal
          key={custom.id}
          exercise={custom}
          isNew
          addLabel="Add to workout"
          onClose={() => setCustom(null)}
          onSave={(saved) => {
            update((s) => addExercises(s, [saved]));
            setCustom(null);
          }}
        />
      ) : null}

      <ConfirmDialog
        visible={dialog === 'finish'}
        title="Complete workout?"
        message={`${totals.totalSets} ${totals.totalSets === 1 ? 'set' : 'sets'} · ${formatVolume(totals.totalVolume)} · ${formatClock(elapsed)}. Sets you have not ticked are not counted.`}
        confirmLabel="Complete and save"
        cancelLabel="Keep going"
        loading={saving}
        onConfirm={() => void finish()}
        onCancel={() => setDialog(null)}
      />
      <ConfirmDialog
        visible={dialog === 'discard'}
        title="Discard this workout?"
        message="Everything you logged in this session will be lost."
        confirmLabel="Discard"
        destructive
        onConfirm={discard}
        onCancel={() => setDialog(null)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: { gap: spacing.sm },
  list: { gap: spacing.md, paddingBottom: spacing.md },
});
