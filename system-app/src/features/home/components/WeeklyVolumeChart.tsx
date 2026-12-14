import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui';
import { compactNumber } from '@/features/sessions/stats';
import { DAY_KEYS, DAY_LABELS, type DayKey } from '@/lib/dates';
import { radius, spacing, useTheme } from '@/theme';

export interface WeeklyVolumeChartProps {
  /** Kilograms lifted per day, Monday to Sunday. */
  volumeByDay: Record<DayKey, number>;
  /** Highlighted day. */
  today: DayKey;
}

const BAR_AREA = 96;
const MIN_BAR = 6;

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
      {DAY_KEYS.map((key) => {
        const value = volumeByDay[key];
        const isToday = key === today;
        const height = value > 0 ? Math.max(MIN_BAR, (value / max) * BAR_AREA) : 3;

        return (
          <View key={key} style={styles.column}>
            <Text variant="caption" color="textSecondary" numberOfLines={1}>
              {value > 0 ? compactNumber(value) : ''}
            </Text>
            <View style={styles.barArea}>
              <View
                style={[
                  styles.bar,
                  {
                    height,
                    backgroundColor: value > 0 ? colors.primary : colors.surfaceAlt,
                    opacity: value > 0 && !isToday ? 0.75 : 1,
                  },
                ]}
              />
            </View>
            <Text
              variant="caption"
              color={isToday ? 'primary' : 'textSecondary'}
              style={isToday && styles.todayLabel}
            >
              {DAY_LABELS[key].short}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  chart: { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-end' },
  column: { flex: 1, minWidth: 0, alignItems: 'center', gap: spacing.xs },
  barArea: { height: BAR_AREA, width: '100%', justifyContent: 'flex-end', alignItems: 'center' },
  bar: { width: '70%', maxWidth: 28, borderRadius: radius.sm },
  todayLabel: { fontWeight: '700' },
});
