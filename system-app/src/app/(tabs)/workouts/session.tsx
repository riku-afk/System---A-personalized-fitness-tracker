import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { AccessibilityInfo, ScrollView, StyleSheet, View } from 'react-native';

import {
  Button,
  Card,
  ConfirmDialog,
  LoadingCard,
  Screen,
  ScreenHeader,
  Text,
} from '@/components/ui';
import { ExerciseEditorModal } from '@/features/plan/components/ExerciseEditorModal';
import { ExercisePickerModal } from '@/features/plan/components/ExercisePickerModal';
import { blankExercise, exerciseFromLibrary } from '@/features/plan/exercises';
import { pendingSession, useOutboxStore } from '@/features/sync/outbox';
import { syncPendingWorkouts } from '@/features/sync/syncWorkouts';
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
  setSkipped,
  skipRest,
  toggleSetDone,
  updateSet,
} from '@/features/sessions/logic';
import { WORKOUTS_HREF } from '@/lib/routes';
import { MAX_SESSION_EXERCISES } from '@/lib/schemas';
import { useNow } from '@/lib/useNow';
import { showError, showInfo } from '@/lib/toast';
import { useAuthStore } from '@/store/auth';
import { useRewardStore } from '@/store/reward';
import { selectActiveSession, useSessionHydrated, useSessionStore } from '@/store/session';
import { useSessionsStore } from '@/store/sessions';
import { radius, spacing, useTheme } from '@/theme';

type Dialog = 'finish' | 'discard' | null;

export default function WorkoutSessionScreen() {
  const router = useRouter();
  const uid = useAuthStore((s) => s.user?.uid);
  const hydrated = useSessionHydrated();
  const session = useSessionStore(selectActiveSession(uid));
  const update = useSessionStore((s) => s.update);
  const clear = useSessionStore((s) => s.clear);
  const now = useNow();
  const { colors } = useTheme();

  const [dialog, setDialog] = useState<Dialog>(null);
  const [saving, setSaving] = useState(false);
  const [picking, setPicking] = useState(false);
  const [custom, setCustom] = useState<ReturnType<typeof blankExercise> | null>(null);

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
        <View style={styles.metaRow}>
          <View
            accessible
            accessibilityLabel={`${formatClock(elapsed)} elapsed`}
            style={[styles.pill, { backgroundColor: colors.surfaceAlt }]}
          >
            <Text variant="label">{formatClock(elapsed)} elapsed</Text>
          </View>
          <Text
            color="textSecondary"
            accessibilityLabel={`${totals.totalSets} sets, ${formatVolume(totals.totalVolume)}`}
          >
            {totals.totalSets} {totals.totalSets === 1 ? 'set' : 'sets'} {'·'}{' '}
            {formatVolume(totals.totalVolume)}
          </Text>
        </View>
      </View>

      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
      >
        {session.exercises.length === 0 ? (
          <Card>
            <Text variant="heading">Empty workout</Text>
            <Text color="textSecondary">Add an exercise to start logging sets.</Text>
          </Card>
        ) : null}

        {session.exercises.map((exercise, position) => (
          <ExerciseCard
            key={exercise.key}
            exercise={exercise}
            position={position + 1}
            count={session.exercises.length}
            onChangeSet={(index, patch) => update((s) => updateSet(s, exercise.key, index, patch))}
            onToggleSet={(index) =>
              update((s) => toggleSetDone(s, exercise.key, index, Date.now()))
            }
            onAddSet={() => update((s) => addSet(s, exercise.key))}
            onRemoveSet={(index) => update((s) => removeSet(s, exercise.key, index))}
            onToggleSkip={() => update((s) => setSkipped(s, exercise.key, !exercise.skipped))}
          />
        ))}

        <Button title="Add exercise" variant="secondary" onPress={() => setPicking(true)} />
        <Button title="Discard workout" variant="ghost" onPress={() => setDialog('discard')} />
      </ScrollView>

      {resting ? (
        <RestTimerBar
          remaining={remaining}
          onAdjust={(delta) => update((s) => adjustRest(s, delta, Date.now()))}
          onDismiss={() => update(skipRest)}
        />
      ) : null}

      <Button
        title="Finish workout"
        onPress={() => setDialog('finish')}
        disabled={totals.totalSets === 0}
        accessibilityHint={totals.totalSets === 0 ? 'Tick at least one set first' : undefined}
      />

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
        title="Finish workout?"
        message={`${totals.totalSets} ${totals.totalSets === 1 ? 'set' : 'sets'} · ${formatVolume(totals.totalVolume)} · ${formatClock(elapsed)}. Sets you have not ticked are not counted.`}
        confirmLabel="Finish and save"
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
  metaRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.md },
  pill: { borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: spacing.xs },
  list: { gap: spacing.md, paddingBottom: spacing.md },
});
