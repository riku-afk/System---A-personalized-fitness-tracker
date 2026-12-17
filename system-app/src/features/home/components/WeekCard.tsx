import { StyleSheet, View } from 'react-native';

import { Card, Glyph, Text } from '@/components/ui';
import type { StreakStats, WeekStats } from '@/features/sessions/stats';
import { formatDuration } from '@/features/sessions/logic';
import type { WeekDay } from '@/features/home/week';
import { radius, spacing, useTheme } from '@/theme';

const DAY = 38;

/** "3h 06m": short enough for a third of the card. Screen readers get `formatDuration` instead. */
function shortDuration(totalSeconds: number): string {
  const minutes = Math.max(0, Math.round(totalSeconds / 60));
  if (minutes < 60) return `${minutes}m`;
  return `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, '0')}m`;
}

function DayDot({ day }: { day: WeekDay }) {
  const { colors } = useTheme();
  const base = { width: DAY, height: DAY, borderRadius: DAY / 2 };

  let look;
  switch (day.status) {
    case 'done':
      look = { ...base, backgroundColor: colors.primary };
      break;
    case 'today':
      look = { ...base, borderWidth: 2, borderColor: colors.primary };
      break;
    case 'next':
      look = { ...base, backgroundColor: colors.surfaceAlt };
      break;
    case 'missed':
      look = { ...base, borderWidth: 1.5, borderColor: colors.border };
      break;
    case 'rest':
      look = {
        ...base,
        borderWidth: 1,
        borderStyle: 'dashed' as const,
        borderColor: colors.border,
      };
      break;
  }

  return (
    <View style={styles.dayCol}>
      <Text
        variant="eyebrow"
        style={[styles.dayLetter, { color: day.isToday ? colors.primary : colors.textSecondary }]}
      >
        {day.letter}
      </Text>
      <View style={[styles.dayDot, look]}>
        {day.status === 'done' ? (
          <Glyph name="check" size={17} color={colors.onPrimary} strokeWidth={2.6} />
        ) : day.initial ? (
          <Text
            variant="label"
            style={{
              color: day.status === 'today' ? colors.primary : colors.textSecondary,
              fontWeight: '800',
              opacity: day.status === 'missed' ? 0.55 : 1,
            }}
          >
            {day.initial}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

export interface WeekCardProps {
  days: WeekDay[];
  stats: WeekStats;
  streak: StreakStats;
}

/**
 * This week at a glance: which days are done, how much you did, and whether the sets went to the
 * upper body, lower body or core. Everything resets on Monday.
 */
export function WeekCard({ days, stats, streak }: WeekCardProps) {
  const { colors } = useTheme();
  const { upper, lower, core } = stats.setsByRegion;
  const unit = (n: number) => (n === 1 ? 'set' : 'sets');
  const splitLabel =
    `Sets this week. Upper body: ${upper} ${unit(upper)}, lower body: ${lower} ${unit(lower)}` +
    (core > 0 ? `, core: ${core} ${unit(core)}` : '');
  const workouts = stats.planned ? `${stats.workouts} / ${stats.planned}` : String(stats.workouts);

  const numbers = [
    { label: 'Sets', value: String(stats.sets), speak: String(stats.sets) },
    {
      label: 'Time trained',
      value: shortDuration(stats.seconds),
      speak: formatDuration(stats.seconds),
    },
    {
      label: 'Streak',
      value: `${streak.current}`,
      unit: ' d',
      speak: `${streak.current} ${streak.current === 1 ? 'day' : 'days'}`,
    },
  ];

  return (
    <Card style={styles.card}>
      <View style={styles.head}>
        <Text variant="heading" accessibilityRole="header">
          This week
        </Text>
        <Text variant="eyebrow" color="textSecondary" accessibilityLabel={`Workouts: ${workouts}`}>
          {stats.planned
            ? `${stats.workouts} of ${stats.planned} workouts`
            : `${stats.workouts} workouts`}
        </Text>
      </View>

      <View style={styles.strip}>
        {days.map((day) => (
          <View key={day.key} accessible accessibilityLabel={day.label} style={styles.stripCell}>
            <DayDot day={day} />
          </View>
        ))}
      </View>

      <View style={[styles.numbers, { borderTopColor: colors.border }]}>
        {numbers.map((n, i) => (
          <View
            key={n.label}
            accessible
            accessibilityLabel={`${n.label}: ${n.speak}`}
            style={[styles.number, i > 0 && { borderLeftColor: colors.border, borderLeftWidth: 1 }]}
          >
            <Text variant="title" style={styles.numberValue} numberOfLines={1} adjustsFontSizeToFit>
              {n.value}
              {n.unit ? (
                <Text variant="label" color="textSecondary">
                  {n.unit}
                </Text>
              ) : null}
            </Text>
            <Text variant="caption" color="textSecondary">
              {n.label}
            </Text>
          </View>
        ))}
      </View>

      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={splitLabel}
        style={styles.split}
      >
        <View style={[styles.track, { backgroundColor: colors.surfaceAlt }]}>
          {upper > 0 ? <View style={{ flex: upper, backgroundColor: colors.primary }} /> : null}
          {lower > 0 ? (
            <View style={{ flex: lower, backgroundColor: colors.musclePrimary }} />
          ) : null}
          {core > 0 ? <View style={{ flex: core, backgroundColor: colors.textSecondary }} /> : null}
        </View>
        <View style={styles.legend}>
          {[
            ['Upper', upper, colors.primary],
            ['Lower', lower, colors.musclePrimary],
            ['Core', core, colors.textSecondary],
          ].map(([name, n, color]) => (
            <View key={name as string} style={styles.legendItem}>
              <View style={[styles.swatch, { backgroundColor: color as string }]} />
              <Text variant="caption" color="textSecondary">
                {name}
              </Text>
              <Text variant="caption" style={styles.legendValue}>
                {n as number}
              </Text>
            </View>
          ))}
        </View>
      </View>

      <Text variant="caption" color="textSecondary">
        {stats.workouts === 0 ? 'No workouts logged yet this week. ' : ''}Resets on Monday.
      </Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.lg },
  head: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  strip: { flexDirection: 'row' },
  stripCell: { flex: 1, alignItems: 'center' },
  dayCol: { alignItems: 'center', gap: spacing.sm - 1 },
  dayLetter: { fontSize: 10, letterSpacing: 0.5 },
  dayDot: { alignItems: 'center', justifyContent: 'center' },
  numbers: { flexDirection: 'row', borderTopWidth: 1, paddingTop: spacing.lg },
  number: { flex: 1, paddingHorizontal: spacing.md, gap: 2 },
  numberValue: { fontSize: 24, lineHeight: 28, fontWeight: '800' },
  split: { gap: spacing.sm + 2 },
  track: {
    height: 10,
    borderRadius: radius.pill,
    overflow: 'hidden',
    flexDirection: 'row',
    gap: 2,
  },
  legend: { flexDirection: 'row', gap: spacing.lg },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs + 2 },
  swatch: { width: 8, height: 8, borderRadius: 3 },
  legendValue: { fontWeight: '800' },
});
