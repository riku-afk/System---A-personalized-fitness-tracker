import { Pressable, StyleSheet, View } from 'react-native';
import { useReorderableDrag } from 'react-native-reorderable-list';

import { Button, Text } from '@/components/ui';
import { formatMuscles, formatPrescription } from '@/features/plan/exercises';
import type { PlanExercise } from '@/lib/schemas';
import { minTouchTarget, radius, spacing, useTheme } from '@/theme';

export interface ExerciseRowProps {
  exercise: PlanExercise;
  index: number;
  count: number;
  onEdit: () => void;
  onRemove: () => void;
  /** Keyboard/screen-reader alternative to dragging. */
  onMove: (to: number) => void;
}

/**
 * One exercise in the day editor. Drag the handle to reorder (screen readers get move
 * actions instead) and use Edit to set the target weight, sets and reps.
 */
export function ExerciseRow({
  exercise,
  index,
  count,
  onEdit,
  onRemove,
  onMove,
}: ExerciseRowProps) {
  const { colors } = useTheme();
  const drag = useReorderableDrag();

  return (
    <View
      accessibilityActions={[
        ...(index > 0 ? [{ name: 'moveUp', label: 'Move up' }] : []),
        ...(index < count - 1 ? [{ name: 'moveDown', label: 'Move down' }] : []),
      ]}
      onAccessibilityAction={(event) => {
        if (event.nativeEvent.actionName === 'moveUp') onMove(index - 1);
        if (event.nativeEvent.actionName === 'moveDown') onMove(index + 1);
      }}
      style={[styles.row, { backgroundColor: colors.surface, borderColor: colors.border }]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Reorder ${exercise.name}`}
        accessibilityHint="Press and hold, then drag"
        onPressIn={drag}
        style={styles.handle}
      >
        <Text color="textSecondary" style={styles.handleGlyph}>
          {'☰'}
        </Text>
      </Pressable>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Edit ${exercise.name}, ${formatPrescription(exercise)}`}
        onPress={onEdit}
        style={styles.body}
      >
        <Text variant="label">{exercise.name}</Text>
        <Text variant="caption" color="textSecondary">
          {formatPrescription(exercise)}
        </Text>
        <Text variant="caption" color="textSecondary">
          {formatMuscles(exercise.primaryMuscles)}
          {exercise.secondaryMuscles.length > 0
            ? ` (+ ${formatMuscles(exercise.secondaryMuscles)})`
            : ''}
        </Text>
      </Pressable>

      <View style={styles.actions}>
        <Button
          title="Edit"
          variant="secondary"
          accessibilityLabel={`Edit ${exercise.name}`}
          accessibilityHint="Set the target weight, sets and reps"
          onPress={onEdit}
        />
        <Button
          title="Remove"
          variant="ghost"
          accessibilityLabel={`Remove ${exercise.name}`}
          onPress={onRemove}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radius.md,
    borderWidth: 1,
    marginBottom: spacing.sm,
  },
  handle: {
    width: minTouchTarget,
    minHeight: minTouchTarget + spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  handleGlyph: { fontSize: 20 },
  actions: { gap: spacing.xs, paddingRight: spacing.sm, paddingVertical: spacing.sm },
  body: { flex: 1, paddingVertical: spacing.md, gap: 2 },
});
