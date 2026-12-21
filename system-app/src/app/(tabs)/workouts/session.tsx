import { Stack, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, ScrollView, StyleSheet, View } from 'react-native';

import {
  Button,
  Card,
  ConfirmDialog,
  Glyph,
  LoadingCard,
  ModalSheet,
  Screen,
  Text,
} from '@/components/ui';
import { PressableScale } from '@/components/ui/PressableScale';
import { RiseIn } from '@/components/ui/RiseIn';
import { ScreenScrollContext, useScrollKeeper } from '@/components/ui/Screen';
import { ExerciseEditorModal } from '@/features/plan/components/ExerciseEditorModal';
import { ExercisePickerModal } from '@/features/plan/components/ExercisePickerModal';
import { needsWeight } from '@/features/plan/exerciseLibrary';
import { blankExercise, exerciseFromLibrary } from '@/features/plan/exercises';
import { pendingSession, useOutboxStore } from '@/features/sync/outbox';
import { syncPendingWorkouts } from '@/features/sync/syncWorkouts';
import { ExerciseBlock } from '@/features/sessions/components/ExerciseBlock';
import { RestBar } from '@/features/sessions/components/RestBar';
import { SessionHeader } from '@/features/sessions/components/SessionHeader';
import {
  addExercises,
  addSet,
  adjustRest,
  buildSessionContent,
  DEFAULT_REST_SECONDS,
  formatClock,
  formatDuration,
  formatVolume,
  isExerciseDone,
  liveTotals,
  nextExerciseKey,
  nextUpLabel,
  previousSets,
  removeSet,
  setSkipped,
  skipRest,
  toggleSetDone,
  updateSet,
} from '@/features/sessions/logic';
import { haptics } from '@/lib/haptics';
import { WORKOUTS_HREF } from '@/lib/routes';
import { MAX_SESSION_EXERCISES } from '@/lib/schemas';
import { useNow } from '@/lib/useNow';
import { showError, showInfo } from '@/lib/toast';
import { useAuthStore } from '@/store/auth';
import { useRewardStore } from '@/store/reward';
import { selectActiveSession, useSessionHydrated, useSessionStore } from '@/store/session';
import { useSessionsStore } from '@/store/sessions';
import { radius, spacing, useTheme } from '@/theme';
import { motion } from '@/theme/motion';

type Dialog = 'finish' | 'discard' | null;

/** Wait this long after the last set of an exercise is ticked before it folds and the next opens. */
const ADVANCE_MS = 600;

export default function WorkoutSessionScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const uid = useAuthStore((s) => s.user?.uid);
  const restSeconds = useAuthStore((s) => s.profile?.settings?.restSeconds ?? DEFAULT_REST_SECONDS);
  const hydrated = useSessionHydrated();
  const session = useSessionStore(selectActiveSession(uid));
  const update = useSessionStore((s) => s.update);
  const clear = useSessionStore((s) => s.clear);
  const history = useSessionsStore((s) => s.sessions);

  const [dialog, setDialog] = useState<Dialog>(null);
  const [saving, setSaving] = useState(false);
  const [picking, setPicking] = useState(false);
  const [custom, setCustom] = useState<ReturnType<typeof blankExercise> | null>(null);
  // Which exercise is unfolded. Undefined until the user picks one: the first unfinished opens.
  const [chosen, setChosen] = useState<string | null | undefined>(undefined);
  const { ref: scrollRef, api: scrollApi, scrollProps } = useScrollKeeper();
  const tops = useRef<Record<string, number>>({});
  // An exercise that opened by itself and may need to be brought back into view (see openExercise).
  const reveal = useRef<string | null>(null);
  const advance = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => void (advance.current && clearTimeout(advance.current)), []);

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

  const exercises = session.exercises;
  const totals = liveTotals(session);
  const resting = session.restEndsAt !== null;
  const firstOpen = exercises.find((e) => !isExerciseDone(e))?.key ?? null;
  const openKey = chosen === undefined ? firstOpen : chosen;
  const setsTotal = exercises.reduce((n, e) => n + (e.skipped ? 0 : e.sets.length), 0);
  const unticked = setsTotal - totals.totalSets;

  /**
   * Unfolds an exercise. When the user taps a card it also comes to the top of the list, which
   * makes up for the card that folds above it. When the app opens the next exercise by itself
   * (after the last set, or a skip) the page stays where it is: the cards just cascade. It only
   * moves, and only upwards, if the folding card left the new one above the visible area.
   */
  const openExercise = (key: string | null, byUser = true) => {
    setChosen(key);
    if (!key) return;
    if (byUser) {
      const y = tops.current[key];
      if (y !== undefined)
        scrollRef.current?.scrollTo({ y: Math.max(0, y - spacing.md), animated: true });
    } else if (key !== openKey) {
      reveal.current = key;
    }
  };

  /** Once an exercise that opened by itself is laid out, keeps its header from sitting above the screen. */
  const keepInView = (key: string, y: number) => {
    if (reveal.current !== key) return;
    reveal.current = null;
    const top = y - spacing.md;
    if (top < scrollApi.getMetrics().offset)
      scrollRef.current?.scrollTo({ y: Math.max(0, top), animated: true });
  };

  /** After a tick: once the exercise is complete, fold it and open the next one a moment later. */
  const afterTick = (key: string, nowDone: boolean) => {
    if (advance.current) clearTimeout(advance.current);
    if (!nowDone) return;
    advance.current = setTimeout(() => {
      const state = useSessionStore.getState().session;
      if (!state) return;
      const here = state.exercises.find((e) => e.key === key);
      if (!here || !isExerciseDone(here)) return;
      openExercise(nextExerciseKey(state.exercises, key), false);
    }, ADVANCE_MS);
  };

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
      if (done && done.reward.rewarded) {
        useRewardStore.getState().show(done.reward);
        AccessibilityInfo.announceForAccessibility('Workout saved');
      } else if (done) {
        // Only the first workout of a day earns XP and coins; this one is kept in history.
        showInfo(
          'Workout saved',
          'You already earned XP and coins today. This one is in your history.',
        );
        AccessibilityInfo.announceForAccessibility('Workout saved. No more XP or coins today.');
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
      <SessionHeader
        title={session.title}
        startedAt={session.startedAt}
        setsDone={totals.totalSets}
        setsTotal={setsTotal}
        volume={totals.totalVolume}
        exercises={exercises.map(isExerciseDone)}
        onMinimize={() => (router.canGoBack() ? router.back() : router.replace(WORKOUTS_HREF))}
        onFinish={() => setDialog('finish')}
      />

      <ScreenScrollContext.Provider value={scrollApi}>
        <ScrollView
          ref={scrollRef}
          style={styles.flex}
          contentContainerStyle={styles.list}
          keyboardShouldPersistTaps="handled"
          {...scrollProps}
        >
          {exercises.length === 0 ? (
            <RiseIn rise={motion.enter.rise} ms={motion.enter.ms}>
              <Card>
                <Text variant="heading">Empty workout</Text>
                <Text color="textSecondary">Add an exercise to start logging sets.</Text>
              </Card>
            </RiseIn>
          ) : null}

          {exercises.map((exercise, index) => (
            <ExerciseBlock
              key={exercise.key}
              exercise={exercise}
              position={index + 1}
              open={openKey === exercise.key}
              previous={previousSets(history, exercise.exerciseId)}
              onLayout={(event) => {
                tops.current[exercise.key] = event.nativeEvent.layout.y;
                keepInView(exercise.key, event.nativeEvent.layout.y);
              }}
              onToggleOpen={() => openExercise(openKey === exercise.key ? null : exercise.key)}
              onChangeSet={(i, patch) => update((s) => updateSet(s, exercise.key, i, patch))}
              onToggleSet={(i) => {
                const set = exercise.sets[i];
                // A weighted lift ticked at 0 kg would log no volume: ask for the weight first.
                if (set && !set.done && set.weight <= 0 && needsWeight(exercise.name)) {
                  showError(
                    'Add the weight first',
                    `Enter the kg for ${exercise.name} set ${i + 1}, then tick it.`,
                  );
                  AccessibilityInfo.announceForAccessibility(
                    `Enter the weight for ${exercise.name} set ${i + 1} first`,
                  );
                  return;
                }
                // Keep this exercise open while its last set is ticked; the advance comes after a beat.
                if (chosen === undefined) setChosen(openKey);
                update((s) => toggleSetDone(s, exercise.key, i, Date.now(), restSeconds));
                const next = useSessionStore
                  .getState()
                  .session?.exercises.find((e) => e.key === exercise.key);
                const nowDone = !!next && isExerciseDone(next);
                if (nowDone) haptics.success();
                else haptics.tap();
                afterTick(exercise.key, nowDone);
              }}
              onAddSet={() => update((s) => addSet(s, exercise.key))}
              onRemoveSet={(i) => update((s) => removeSet(s, exercise.key, i))}
              onToggleSkip={() => {
                const skipping = !exercise.skipped;
                update((s) => setSkipped(s, exercise.key, skipping));
                if (skipping && openKey === exercise.key) {
                  const after = useSessionStore.getState().session?.exercises ?? [];
                  openExercise(nextExerciseKey(after, exercise.key), false);
                }
              }}
            />
          ))}

          {exercises.length > 0 && firstOpen === null ? (
            <RiseIn rise={motion.enter.rise} ms={motion.enter.ms}>
              <Card accessibilityLiveRegion="polite">
                <Text variant="heading">All exercises done</Text>
                <Text color="textSecondary">Add another exercise, or finish your workout.</Text>
              </Card>
            </RiseIn>
          ) : null}

          <PressableScale
            accessibilityRole="button"
            accessibilityLabel="Add exercise"
            onPress={() => setPicking(true)}
            style={[styles.add, { borderColor: colors.borderStrong }]}
          >
            <Glyph name="plus" size={16} color={colors.textSecondary} />
            <Text variant="label" color="textSecondary">
              Add exercise
            </Text>
          </PressableScale>
          <Button title="Discard workout" variant="ghost" onPress={() => setDialog('discard')} />
        </ScrollView>
      </ScreenScrollContext.Provider>

      {resting ? (
        <RestBar
          session={session}
          restSeconds={restSeconds}
          nextLabel={nextUpLabel(exercises, openKey)}
          onAdjust={(delta) => update((s) => adjustRest(s, delta, Date.now()))}
          onDismiss={() => update(skipRest)}
        />
      ) : null}

      <ExercisePickerModal
        visible={picking}
        onClose={() => setPicking(false)}
        limit={MAX_SESSION_EXERCISES - exercises.length}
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

      <FinishSheet
        visible={dialog === 'finish'}
        title={session.title}
        startedAt={session.startedAt}
        sets={totals.totalSets}
        volume={totals.totalVolume}
        unticked={unticked}
        saving={saving}
        onFinish={() => void finish()}
        onClose={() => setDialog(null)}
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

interface FinishSheetProps {
  visible: boolean;
  title: string;
  startedAt: number;
  sets: number;
  volume: number;
  /** Sets that are not ticked and so will not count. */
  unticked: number;
  saving: boolean;
  onFinish: () => void;
  onClose: () => void;
}

/** The last look before saving: totals, a warning for unticked sets, then save or keep going. */
function FinishSheet({
  visible,
  title,
  startedAt,
  sets,
  volume,
  unticked,
  saving,
  onFinish,
  onClose,
}: FinishSheetProps) {
  const { colors } = useTheme();
  const now = useNow();
  const seconds = (now - startedAt) / 1000;
  const cells: [string, string][] = [
    ['Sets', String(sets)],
    ['Volume', formatVolume(volume)],
    ['Time', formatDuration(seconds)],
  ];

  return (
    <ModalSheet visible={visible} title="Finish workout?" onClose={onClose}>
      <View style={styles.sheet}>
        <Text color="textSecondary">{`${title} · ${formatClock(seconds)}`}</Text>
        <View style={styles.sheetStats}>
          {cells.map(([label, value]) => (
            <View
              key={label}
              accessible
              accessibilityLabel={`${label}: ${value}`}
              style={[styles.sheetStat, { backgroundColor: colors.surfaceAlt }]}
            >
              <Text variant="heading">{value}</Text>
              <Text variant="eyebrow" color="textSecondary">
                {label}
              </Text>
            </View>
          ))}
        </View>
        {sets === 0 ? (
          <Text color="warning">Tick at least one set before you finish.</Text>
        ) : unticked > 0 ? (
          <Text color="warning">
            {`${unticked} unticked ${unticked === 1 ? 'set' : 'sets'} won’t be counted.`}
          </Text>
        ) : null}
        <Button
          title="Finish and save"
          loading={saving}
          disabled={sets === 0}
          onPress={onFinish}
          accessibilityHint={sets === 0 ? 'Tick at least one set first' : undefined}
        />
        <Button title="Keep going" variant="ghost" onPress={onClose} />
      </View>
    </ModalSheet>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  list: { gap: spacing.md, paddingBottom: spacing.md },
  add: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    minHeight: 52,
    borderRadius: radius.card,
    borderWidth: 1,
    borderStyle: 'dashed',
  },
  sheet: { gap: spacing.md, paddingBottom: spacing.xl },
  sheetStats: { flexDirection: 'row', gap: spacing.sm },
  sheetStat: { flex: 1, gap: 2, padding: spacing.md, borderRadius: radius.md },
});
