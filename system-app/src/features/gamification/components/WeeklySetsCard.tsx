import { format } from 'date-fns';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Card, Text } from '@/components/ui';
import { spacing, useTheme } from '@/theme';
import { PressableScale } from '@/components/ui/PressableScale';

export interface WeeklySetsCardProps {
  /** Oldest first; the last week is the current one. */
  weeks: { start: Date; sets: number }[];
}

const CHART_HEIGHT = 104;

/** Sets per week for the last eight weeks. Tap a bar to read its week. */
export function WeeklySetsCard({ weeks }: WeeklySetsCardProps) {
  const { colors } = useTheme();
  const last = weeks.length - 1;
  const [picked, setPicked] = useState<number | null>(null);
  const selected = picked ?? last;
  const max = Math.max(1, ...weeks.map((w) => w.sets));
  // The average of the weeks before this one: this week is still in progress.
  const past = weeks.slice(0, last);
  const average = past.length
    ? Math.round(past.reduce((sum, w) => sum + w.sets, 0) / past.length)
    : 0;
  const sets = weeks[selected]?.sets ?? 0;
  const labelFor = (i: number) => (i === last ? 'Now' : format(weeks[i].start, 'd/M'));

  return (
    <Card>
      <View style={styles.head}>
        <View>
          <Text variant="eyebrow" color="textSecondary">
            Sets per week
          </Text>
          <Text variant="display" style={styles.big} accessibilityLiveRegion="polite">
            {sets}
            <Text variant="label" color="textSecondary">
              {selected === last
                ? ' this week'
                : ` week of ${format(weeks[selected].start, 'd MMM')}`}
            </Text>
          </Text>
        </View>
        <Text variant="caption" color="textSecondary">
          {past.length}-week avg <Text variant="label">{average}</Text>
        </Text>
      </View>

      <View accessibilityRole="radiogroup" accessibilityLabel="Sets per week" style={styles.chart}>
        {weeks.map((week, i) => {
          const isSelected = i === selected;
          return (
            <PressableScale
              key={week.start.getTime()}
              accessibilityRole="radio"
              accessibilityLabel={`${i === last ? 'This week' : `Week of ${format(week.start, 'd MMM')}`}: ${week.sets} sets`}
              accessibilityState={{ selected: isSelected }}
              onPress={() => setPicked(i)}
              style={styles.slot}
            >
              <View
                style={[
                  styles.bar,
                  {
                    height: Math.max(4, (week.sets / max) * CHART_HEIGHT),
                    backgroundColor: isSelected ? colors.primary : colors.surfaceAlt,
                    opacity: !isSelected && i === last ? 0.7 : 1,
                  },
                ]}
              />
              <Text
                variant="caption"
                color={isSelected ? 'text' : 'textSecondary'}
                style={[styles.tick, isSelected && styles.tickOn]}
                numberOfLines={1}
              >
                {labelFor(i)}
              </Text>
            </PressableScale>
          );
        })}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' },
  big: { fontSize: 32, lineHeight: 38 },
  chart: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.sm,
    height: CHART_HEIGHT + 28,
  },
  slot: {
    flex: 1,
    justifyContent: 'flex-end',
    alignItems: 'stretch',
    gap: spacing.xs + 2,
    minHeight: 44,
  },
  bar: {
    borderTopLeftRadius: 8,
    borderTopRightRadius: 8,
    borderBottomLeftRadius: 4,
    borderBottomRightRadius: 4,
  },
  tick: { textAlign: 'center', fontSize: 9 },
  tickOn: { fontWeight: '800' },
});
