import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Button, Card, ConfirmDialog, Screen, Text } from '@/components/ui';
import { authErrorMessage } from '@/features/auth/errors';
import { ExerciseEditorModal } from '@/features/plan/components/ExerciseEditorModal';
import { ExercisePickerModal } from '@/features/plan/components/ExercisePickerModal';
import { blankExercise, exerciseFromLibrary } from '@/features/plan/exercises';
import { saveSession } from '@/features/sessions/api';
import { ExerciseCard } from '@/features/sessions/components/ExerciseCard';
import { RestTimerBar } from '@/features/sessions/components/RestTimerBar';
import {
  addExercise,
  addSet,
  adjustRest,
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
import { useNow } from '@/lib/useNow';
import { showError } from '@/lib/toast';
import { useAuthStore } from '@/store/auth';
import { selectActiveSession, useSessionHydrated, useSessionStore } from '@/store/session';
import { useSessionsStore } from '@/store/sessions';
import { spacing } from '@/theme';

type Dialog = 'finish' | 'discard' | null;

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

  if (!hydrated) {
    return (
      <Screen>
        <Text color="textSecondary">Loading your workout...</Text>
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
      const saved = await saveSession(uid, session);
      useSessionsStore.getState().upsert(saved);
      // Leave first, so this screen never flashes its empty state.
      router.replace({
        pathname: '/workouts/history/[id]',
        params: { id: saved.id, finished: '1' },
      });
      clear();
    } catch (error) {
      setDialog(null);
      showError(authErrorMessage(error));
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
        <View style={styles.stat}>
          <Text variant="caption" color="textSecondary">
            Time
          </Text>
          <Text variant="heading" accessibilityLabel={`Elapsed ${formatClock(elapsed)}`}>
            {formatClock(elapsed)}
          </Text>
        </View>
        <View style={styles.stat}>
          <Text variant="caption" color="textSecondary">
            Sets
          </Text>
          <Text variant="heading">{totals.totalSets}</Text>
        </View>
        <View style={styles.stat}>
          <Text variant="caption" color="textSecondary">
            Volume
          </Text>
          <Text variant="heading">{formatVolume(totals.totalVolume)}</Text>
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

        {session.exercises.map((exercise) => (
          <ExerciseCard
            key={exercise.key}
            exercise={exercise}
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
        onPick={(entry) => {
          update((s) => addExercise(s, exerciseFromLibrary(entry)));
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
            update((s) => addExercise(s, saved));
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
  header: { flexDirection: 'row', gap: spacing.md },
  stat: { flex: 1, gap: 2 },
  list: { gap: spacing.md, paddingBottom: spacing.md },
});
