import { StyleSheet, View } from 'react-native';

import { Card, Text } from '@/components/ui';
import { formatPrescription } from '@/features/plan/exercises';
import { DAY_KEYS, DAY_LABELS } from '@/lib/dates';
import type { SplitDays } from '@/lib/schemas';
import { spacing } from '@/theme';

/** Every planned day of a split, with its exercises. */
export function SplitDaysList({ days }: { days: SplitDays }) {
  return (
    <View style={styles.list}>
      {DAY_KEYS.map((key) => {
        const day = days[key];
        if (!day) return null;
        return (
          <Card key={key}>
            <Text variant="label" color="textSecondary">
              {DAY_LABELS[key].long}
            </Text>
            <Text variant="heading">{day.title}</Text>
            {day.restDay ? (
              <Text color="textSecondary">Rest day</Text>
            ) : (
              day.exercises.map((exercise) => (
                <View key={exercise.id} style={styles.exercise}>
                  <Text style={styles.name}>{exercise.name}</Text>
                  <Text color="textSecondary">{formatPrescription(exercise)}</Text>
                </View>
              ))
            )}
          </Card>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.md },
  exercise: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md },
  name: { flex: 1 },
});
