import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { useReorderableDrag } from 'react-native-reorderable-list';

import { Button, Text } from '@/components/ui';
import { formatMuscles, formatPrescription } from '@/features/plan/exercises';
import type { PlanExercise } from '@/lib/schemas';
import { compactTouchTarget, minTouchTarget, radius, spacing, useTheme } from '@/theme';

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
 * One exercise in the day editor. Drag the handle, use the screen-reader move actions, or (on web)
 * the up/down buttons.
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

      {Platform.OS === 'web' ? (
        // Touch screens in a browser cannot drag-and-scroll at once, so offer plain buttons too.
        <View style={styles.moveButtons}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Move ${exercise.name} up`}
            accessibilityState={{ disabled: index === 0 }}
            disabled={index === 0}
            onPress={() => onMove(index - 1)}
            style={[styles.moveButton, index === 0 && styles.moveDisabled]}
          >
            <Text color="textSecondary">▲</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Move ${exercise.name} down`}
            accessibilityState={{ disabled: index >= count - 1 }}
            disabled={index >= count - 1}
            onPress={() => onMove(index + 1)}
            style={[styles.moveButton, index >= count - 1 && styles.moveDisabled]}
          >
            <Text color="textSecondary">▼</Text>
          </Pressable>
        </View>
      ) : null}

      <Button
        title="Remove"
        variant="ghost"
        accessibilityLabel={`Remove ${exercise.name}`}
        onPress={onRemove}
      />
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
  moveButtons: { width: compactTouchTarget },
  moveButton: { height: compactTouchTarget, alignItems: 'center', justifyContent: 'center' },
  moveDisabled: { opacity: 0.3 },
  body: { flex: 1, paddingVertical: spacing.md, gap: 2 },
});
