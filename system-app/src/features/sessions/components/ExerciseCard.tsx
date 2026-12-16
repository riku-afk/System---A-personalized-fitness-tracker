import { AccessibilityInfo, StyleSheet, View } from 'react-native';

import { Segments } from '@/components/ui/DataCard';
import { Button, Card, Text } from '@/components/ui';
import { formatMuscles } from '@/features/plan/exercises';
import { SetRow } from '@/features/sessions/components/SetRow';
import type { LiveExercise } from '@/features/sessions/logic';
import { MAX_SETS, type SessionSet } from '@/lib/schemas';
import { compactTouchTarget, minTouchTarget, spacing } from '@/theme';

export interface ExerciseCardProps {
  exercise: LiveExercise;
  onChangeSet: (index: number, patch: Partial<Pick<SessionSet, 'reps' | 'weight'>>) => void;
  onToggleSet: (index: number) => void;
  onAddSet: () => void;
  onRemoveSet: (index: number) => void;
  onToggleSkip: () => void;
  /** Marks the exercise as done: it leaves the list of exercises still to do. */
  onComplete: () => void;
  /** 1-based place in the workout, for "Exercise 1 of 3". */
  position?: number;
  count?: number;
}

export function ExerciseCard({
  exercise,
  onChangeSet,
  onToggleSet,
  onAddSet,
  onRemoveSet,
  onToggleSkip,
  onComplete,
  position,
  count,
}: ExerciseCardProps) {
  const { name, skipped, sets } = exercise;
  const doneCount = sets.filter((s) => s.done).length;
  const target = exercise.targetWeight
    ? `${exercise.targetSets} × ${exercise.targetReps} · ${exercise.targetWeight} kg`
    : `${exercise.targetSets} × ${exercise.targetReps}`;

  return (
    <Card accessibilityLabel={`${name}${skipped ? ', skipped' : ''}`}>
      <View style={styles.header}>
        <View style={styles.title}>
          {position && count ? (
            <Text variant="eyebrow" color="textSecondary">
              Exercise {position} of {count}
            </Text>
          ) : null}
          <Text variant="heading">{name}</Text>
          <Text variant="caption" color="textSecondary">
            {skipped ? 'Skipped' : `Plan ${target}`} {'·'} {formatMuscles(exercise.primaryMuscles)}
          </Text>
        </View>
        {!skipped ? (
          <Text variant="label" color={doneCount === sets.length ? 'success' : 'textSecondary'}>
            {doneCount}/{sets.length}
          </Text>
        ) : null}
      </View>

      {!skipped && <Segments filled={sets.map((set) => set.done)} />}
      {!skipped ? (
        <View
          style={styles.columns}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          <Text variant="eyebrow" color="textSecondary" style={styles.colSet}>
            Set
          </Text>
          <Text variant="eyebrow" color="textSecondary" style={styles.colField}>
            kg
          </Text>
          <Text variant="eyebrow" color="textSecondary" style={styles.colField}>
            Reps
          </Text>
          <Text variant="eyebrow" color="textSecondary" style={styles.colDone}>
            Done
          </Text>
          <View style={styles.colRemove} />
        </View>
      ) : null}

      {sets.map((set, index) => (
        <SetRow
          // Sets have no identity of their own; the index is their identity.
          key={index}
          index={index}
          exerciseName={name}
          set={set}
          disabled={skipped}
          onChange={(patch) => onChangeSet(index, patch)}
          onToggleDone={() => {
            AccessibilityInfo.announceForAccessibility(
              `${name} set ${index + 1} ${set.done ? 'not done' : 'done'}`,
            );
            onToggleSet(index);
          }}
          onRemove={sets.length > 1 ? () => onRemoveSet(index) : undefined}
        />
      ))}

      <View style={styles.actions}>
        {!skipped && sets.length < MAX_SETS ? (
          <View style={styles.action}>
            <Button
              title="Add set"
              variant="secondary"
              onPress={onAddSet}
              accessibilityLabel={`Add set to ${name}`}
            />
          </View>
        ) : null}
        <View style={styles.action}>
          <Button
            title={skipped ? 'Restore' : 'Skip'}
            variant="ghost"
            onPress={onToggleSkip}
            accessibilityLabel={skipped ? `Restore ${name}` : `Skip ${name}`}
          />
        </View>
      </View>
      {!skipped ? (
        <Button
          title="Complete exercise"
          variant={doneCount === sets.length ? 'primary' : 'secondary'}
          disabled={doneCount === 0}
          onPress={() => {
            AccessibilityInfo.announceForAccessibility(`${name} completed`);
            onComplete();
          }}
          accessibilityLabel={`Complete ${name}`}
          accessibilityHint={doneCount === 0 ? 'Tick at least one set first' : undefined}
        />
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  title: { flex: 1, gap: 2 },
  columns: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  colSet: { width: 28, textAlign: 'center' },
  colField: { flex: 1, textAlign: 'center' },
  colDone: { width: minTouchTarget + spacing.xs, textAlign: 'center' },
  colRemove: { width: compactTouchTarget },
  actions: { flexDirection: 'row', gap: spacing.sm },
  action: { flex: 1 },
});
