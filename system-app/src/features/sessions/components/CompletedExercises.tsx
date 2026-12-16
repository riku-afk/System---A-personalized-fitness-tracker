import { StyleSheet, View } from 'react-native';

import { Button, Card, Text } from '@/components/ui';
import { type LiveExercise, formatVolume, sessionTotals } from '@/features/sessions/logic';
import { compactTouchTarget, spacing } from '@/theme';

export interface CompletedExercisesProps {
  exercises: readonly LiveExercise[];
  onReopen: (key: string) => void;
}

/** Exercises the user has completed. They left the list above; Reopen brings one back. */
export function CompletedExercises({ exercises, onReopen }: CompletedExercisesProps) {
  if (exercises.length === 0) return null;
  return (
    <Card>
      <Text variant="eyebrow" color="textSecondary" accessibilityRole="header">
        Completed · {exercises.length}
      </Text>
      {exercises.map((exercise) => {
        const done = exercise.sets.filter((s) => s.done).length;
        const { totalVolume } = sessionTotals([exercise]);
        const summary = `${done}/${exercise.sets.length} sets${totalVolume > 0 ? ` · ${formatVolume(totalVolume)}` : ''}`;
        return (
          <View key={exercise.key} style={styles.row}>
            <View
              style={styles.text}
              accessible
              accessibilityLabel={`${exercise.name}, ${summary}`}
            >
              <Text variant="label">✓ {exercise.name}</Text>
              <Text variant="caption" color="textSecondary">
                {summary}
              </Text>
            </View>
            <Button
              title="Reopen"
              variant="ghost"
              onPress={() => onReopen(exercise.key)}
              accessibilityLabel={`Reopen ${exercise.name}`}
              style={styles.reopen}
            />
          </View>
        );
      })}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  text: { flex: 1, gap: 2 },
  reopen: { minHeight: compactTouchTarget },
});
