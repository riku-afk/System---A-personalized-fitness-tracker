import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Card, Glyph, Text } from '@/components/ui';
import { formatPrescription } from '@/features/plan/exercises';
import { DAY_KEYS, DAY_LABELS, type DayKey } from '@/lib/dates';
import type { SplitDays } from '@/lib/schemas';
import { spacing, useTheme } from '@/theme';
import { PressableScale } from '@/components/ui/PressableScale';

/**
 * The planned days of a split in one card: the day, how much is in it and its title. Tap a day
 * to see its exercises.
 */
export function SplitDaysList({ days }: { days: SplitDays }) {
  const { colors } = useTheme();
  const [open, setOpen] = useState<DayKey | null>(null);
  const planned = DAY_KEYS.filter((key) => days[key]);

  return (
    <Card style={styles.card} accessibilityLabel="Days of this split">
      {planned.map((key, index) => {
        const day = days[key]!;
        const sets = day.exercises.reduce((sum, e) => sum + e.sets, 0);
        const expanded = open === key && !day.restDay;
        const summary = day.restDay
          ? 'Rest'
          : `${day.exercises.length} ${day.exercises.length === 1 ? 'exercise' : 'exercises'} · ${sets} sets`;
        return (
          <View
            key={key}
            style={
              index < planned.length - 1 && {
                borderBottomColor: colors.border,
                borderBottomWidth: 1,
              }
            }
          >
            <PressableScale
              accessibilityRole="button"
              accessibilityLabel={`${DAY_LABELS[key].long}, ${day.title}, ${summary}`}
              accessibilityState={{ expanded, disabled: day.restDay }}
              disabled={day.restDay}
              onPress={() => setOpen(expanded ? null : key)}
              style={styles.row}
            >
              <View style={styles.rowText}>
                <Text style={styles.dayName}>{DAY_LABELS[key].long}</Text>
                <Text variant="caption" color="textSecondary">
                  {summary}
                </Text>
              </View>
              <Text
                variant="label"
                color={day.restDay ? 'textSecondary' : 'primary'}
                style={styles.title}
                numberOfLines={1}
              >
                {day.restDay ? '–' : day.title}
              </Text>
              {day.restDay ? null : (
                <Glyph
                  name={expanded ? 'chevronDown' : 'chevronRight'}
                  size={16}
                  color={colors.textSecondary}
                />
              )}
            </PressableScale>
            {expanded ? (
              <View style={styles.exercises}>
                {day.exercises.map((exercise) => (
                  <View key={exercise.id} style={styles.exercise}>
                    <Text style={styles.name}>{exercise.name}</Text>
                    <Text color="textSecondary">{formatPrescription(exercise)}</Text>
                  </View>
                ))}
              </View>
            ) : null}
          </View>
        );
      })}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { paddingVertical: 0, paddingHorizontal: spacing.lg, gap: 0 },
  row: {
    minHeight: 60,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  rowText: { flex: 1, gap: 1 },
  dayName: { fontSize: 15.5, lineHeight: 20, fontWeight: '700' },
  title: { maxWidth: '40%', fontWeight: '800' },
  exercises: { gap: spacing.sm, paddingBottom: spacing.md },
  exercise: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md },
  name: { flex: 1 },
});
