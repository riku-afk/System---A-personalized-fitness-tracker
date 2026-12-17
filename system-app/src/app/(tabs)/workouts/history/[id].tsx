import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Pip } from '@/components/Pip';
import { InfiniteBox } from '@/components/ui/InfiniteBox';
import {
  Button,
  Card,
  Chip,
  ConfirmDialog,
  LoadingCard,
  Screen,
  ScreenHeader,
  Text,
} from '@/components/ui';
import { authErrorMessage } from '@/features/auth/errors';
import { formatMuscles } from '@/features/plan/exercises';
import { deleteSession } from '@/features/sessions/api';
import { useOutboxStore } from '@/features/sync/outbox';
import {
  EXERCISE_SUMMARY_ROW_HEIGHT,
  ExerciseSummaryRow,
} from '@/features/sessions/components/ExerciseSummaryRow';
import { StatTile } from '@/features/sessions/components/StatTile';
import { formatDuration, formatSessionDate, formatVolume } from '@/features/sessions/logic';
import { MUSCLE_IDS } from '@/lib/muscles';
import { HISTORY_HREF, WORKOUTS_HREF, shareHref } from '@/lib/routes';
import { showError, showSuccess } from '@/lib/toast';
import { useAuthStore } from '@/store/auth';
import { useSessionsStore } from '@/store/sessions';
import { featurePanel, spacing } from '@/theme';

/** Exercises shown at first, and added each time the list is scrolled to its end. */
const EXERCISES_PER_BATCH = 5;

export default function SessionDetailScreen() {
  const { id, finished } = useLocalSearchParams<{ id: string; finished?: string }>();
  const router = useRouter();
  const uid = useAuthStore((s) => s.user?.uid);
  const loaded = useSessionsStore((s) => s.loaded);
  const session = useSessionsStore((s) => s.sessions.find((x) => x.id === id));
  // On this device but not in Firestore yet.
  const waiting = useSessionsStore((s) => Boolean(id && s.pending[id]));

  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);

  if (!session) {
    return (
      <Screen>
        <Stack.Screen options={{ title: 'Workout' }} />
        {loaded ? (
          <Card>
            <Text variant="heading">Workout not found</Text>
            <Text color="textSecondary">It may have been deleted.</Text>
            <Button title="Back to history" onPress={() => router.replace(HISTORY_HREF)} />
          </Card>
        ) : (
          <LoadingCard label="Loading your workout" lines={4} />
        )}
      </Screen>
    );
  }

  const seconds = (session.endedAt - session.startedAt) / 1000;
  const trained = MUSCLE_IDS.filter((muscle) =>
    session.exercises.some((e) => e.primaryMuscles.includes(muscle)),
  );

  const remove = async () => {
    if (!uid) return;
    setDeleting(true);
    try {
      if (waiting) {
        // Never reached Firestore: take it out of the queue so it does not sync later.
        useOutboxStore.getState().remove(session.id);
        useSessionsStore.getState().dropPending(session.id);
      } else {
        await deleteSession(uid, session.id);
      }
      showSuccess('Workout deleted');
      router.replace(HISTORY_HREF);
    } catch (error) {
      setConfirming(false);
      showError(authErrorMessage(error));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Screen>
      <Stack.Screen options={{ title: session.title }} />

      {finished ? (
        <Card feature accessibilityLiveRegion="polite">
          <View style={styles.celebrate}>
            <View style={styles.celebrateText}>
              <Text variant="eyebrow" style={{ color: featurePanel.textSecondary }}>
                {waiting ? 'Saved on this device' : 'Workout saved'}
              </Text>
              <Text variant="title" style={{ color: featurePanel.text }} accessibilityRole="header">
                Workout complete
              </Text>
              {!waiting && session.xpEarned > 0 ? (
                <Text variant="display" style={{ color: featurePanel.text }}>
                  +{session.xpEarned} XP
                </Text>
              ) : null}
              <Text style={{ color: featurePanel.textSecondary }}>
                {waiting
                  ? 'It will sync when you are back online, and your XP is added then.'
                  : 'Nice work. Your session is saved.'}
              </Text>
            </View>
            <Pip pose="celebrate" height={120} />
          </View>
        </Card>
      ) : null}

      {waiting && !finished ? (
        <Card accessibilityLiveRegion="polite">
          <Text variant="label">Waiting to sync</Text>
          <Text color="textSecondary">
            This workout is saved on this device. It will sync when you are back online.
          </Text>
        </Card>
      ) : null}

      <ScreenHeader eyebrow={formatSessionDate(session.startedAt)} title={session.title} />

      <View style={styles.grid}>
        <StatTile label="Duration" value={formatDuration(seconds)} />
        <StatTile label="Volume" value={formatVolume(session.totalVolume)} />
        <StatTile label="Sets" value={String(session.totalSets)} />
        <StatTile label="Exercises" value={String(session.exercises.length)} />
      </View>

      <Card>
        <Text variant="eyebrow" color="textSecondary">
          Muscles trained
        </Text>
        <View style={styles.chips}>
          {trained.map((muscle) => (
            <Chip key={muscle} label={formatMuscles([muscle])} tone="primary" />
          ))}
        </View>
      </Card>

      <View style={styles.section}>
        <View style={styles.sectionHead}>
          <Text variant="heading" accessibilityRole="header">
            Exercises
          </Text>
          <Text variant="caption" color="textSecondary">
            {`${session.exercises.length} done`}
          </Text>
        </View>
        <Card style={styles.listCard}>
          <InfiniteBox
            variant="plain"
            items={session.exercises}
            // The same exercise can appear twice in one workout, so its place is part of the key.
            keyExtractor={(exercise) =>
              `${exercise.exerciseId}-${session.exercises.indexOf(exercise)}`
            }
            batchSize={EXERCISES_PER_BATCH}
            maxHeight={EXERCISES_PER_BATCH * EXERCISE_SUMMARY_ROW_HEIGHT}
            loadDistance={EXERCISE_SUMMARY_ROW_HEIGHT}
            accessibilityLabel={`Exercises, ${session.exercises.length} in total`}
            renderItem={(exercise, { last }) => (
              <ExerciseSummaryRow exercise={exercise} last={last} />
            )}
          />
        </Card>
      </View>

      <Button
        title={finished ? 'Share workout' : 'Share'}
        variant={finished ? 'primary' : 'secondary'}
        onPress={() => router.push(shareHref(session.id))}
      />
      {finished ? (
        <Button title="Done" variant="secondary" onPress={() => router.replace(WORKOUTS_HREF)} />
      ) : (
        <Button title="Delete workout" variant="ghost" onPress={() => setConfirming(true)} />
      )}

      <ConfirmDialog
        visible={confirming}
        title="Delete this workout?"
        message={
          waiting
            ? 'It has not synced yet and will be removed from this device. This cannot be undone.'
            : 'It will be removed from your history. This cannot be undone.'
        }
        confirmLabel="Delete"
        destructive
        loading={deleting}
        onConfirm={() => void remove()}
        onCancel={() => setConfirming(false)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  celebrate: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  celebrateText: { flex: 1, gap: spacing.xs },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  section: { gap: spacing.md },
  sectionHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  listCard: { paddingVertical: 0, paddingHorizontal: spacing.lg, gap: 0, overflow: 'hidden' },
});
