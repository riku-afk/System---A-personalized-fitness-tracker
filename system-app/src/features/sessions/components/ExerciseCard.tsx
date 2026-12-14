import { StyleSheet, View } from 'react-native';

import { Button, Card, Text } from '@/components/ui';
import { formatMuscles } from '@/features/plan/exercises';
import { SetRow } from '@/features/sessions/components/SetRow';
import type { LiveExercise } from '@/features/sessions/logic';
import { MAX_SETS, type SessionSet } from '@/lib/schemas';
import { spacing } from '@/theme';

export interface ExerciseCardProps {
  exercise: LiveExercise;
  onChangeSet: (index: number, patch: Partial<Pick<SessionSet, 'reps' | 'weight'>>) => void;
  onToggleSet: (index: number) => void;
  onAddSet: () => void;
  onRemoveSet: (index: number) => void;
  onToggleSkip: () => void;
}

export function ExerciseCard({
  exercise,
  onChangeSet,
  onToggleSet,
  onAddSet,
  onRemoveSet,
  onToggleSkip,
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

      {sets.map((set, index) => (
        <SetRow
          // Sets have no identity of their own; the index is their identity.
          key={index}
          index={index}
          exerciseName={name}
          set={set}
          disabled={skipped}
          onChange={(patch) => onChangeSet(index, patch)}
          onToggleDone={() => onToggleSet(index)}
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
    </Card>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  title: { flex: 1, gap: 2 },
  actions: { flexDirection: 'row', gap: spacing.sm },
  action: { flex: 1 },
});
