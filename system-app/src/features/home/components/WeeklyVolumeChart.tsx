import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui';
import { DAY_KEYS, DAY_LABELS, type DayKey } from '@/lib/dates';
import { radius, spacing, useTheme } from '@/theme';

export interface WeeklyVolumeChartProps {
  /** Kilograms lifted per day, Monday to Sunday. */
  volumeByDay: Record<DayKey, number>;
  /** Highlighted day. */
  today: DayKey;
}

const BAR_AREA = 45;
const MIN_BAR = 2;

/**
 * Seven bars, one per day. Plain Views rather than a chart library: it is only
 * seven bars, so this avoids a native dependency and follows the theme exactly.
 */
export function WeeklyVolumeChart({ volumeByDay, today }: WeeklyVolumeChartProps) {
  const { colors } = useTheme();
  const max = Math.max(1, ...DAY_KEYS.map((key) => volumeByDay[key]));

  const summary = DAY_KEYS.map(
    (key) => `${DAY_LABELS[key].long} ${Math.round(volumeByDay[key]).toLocaleString('en-US')} kg`,
  ).join(', ');

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={`Volume lifted per day this week: ${summary}`}
      style={styles.chart}
    >
      <View style={styles.rules} pointerEvents="none">
        {[0, 1, 2].map((i) => (
          <View
            key={i}
            style={{ height: StyleSheet.hairlineWidth, backgroundColor: colors.border }}
          />
        ))}
      </View>
      {DAY_KEYS.map((key) => {
        const value = volumeByDay[key];
        const isToday = key === today;
        const height = value > 0 ? Math.max(MIN_BAR, (value / max) * BAR_AREA) : 0;

        return (
          <View key={key} style={styles.column}>
            <View style={styles.barArea}>
              <View
                style={[
                  styles.bar,
                  {
                    height,
                    // Full strength on every day: faded bars blended into the card and read as a duller green.
                    backgroundColor: value > 0 ? colors.primary : colors.surfaceAlt,
                  },
                ]}
              />
            </View>
            <Text
              variant="caption"
              color={isToday ? 'primary' : 'textSecondary'}
              style={isToday && styles.todayLabel}
            >
              {DAY_LABELS[key].short[0]}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  chart: { flexDirection: 'row', gap: spacing.xs, alignItems: 'flex-end' },
  rules: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: BAR_AREA,
    justifyContent: 'space-between',
  },
  column: { flex: 1, minWidth: 0, alignItems: 'center', gap: spacing.xs },
  barArea: { height: BAR_AREA, width: '100%', justifyContent: 'flex-end', alignItems: 'center' },
  bar: { width: '70%', maxWidth: 28, borderRadius: radius.sm },
  todayLabel: { fontWeight: '700' },
});
