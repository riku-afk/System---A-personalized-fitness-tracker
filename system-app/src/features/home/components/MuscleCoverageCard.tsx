import { StyleSheet, View } from 'react-native';

import { Card, Glyph, Text } from '@/components/ui';
import { ProgressBar } from '@/features/gamification/components/ProgressBar';
import { MUSCLE_GROUPS, type MuscleGroup } from '@/lib/muscles';
import { spacing, radius, useTheme } from '@/theme';

/** A group counts as well covered from this many sets; the bars are scaled to it. */
const FULL_BAR_SETS = 12;

export interface MuscleCoverageCardProps {
  /** Finished sets this week per muscle group. */
  sets: Record<MuscleGroup, number>;
}

/** "A", "A and B", "A, B and C". */
function joinList(items: readonly string[]): string {
  if (items.length < 2) return items.join('');
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

/** Sets this week per muscle group, most trained first, with a nudge for what is still missing. */
export function MuscleCoverageCard({ sets }: MuscleCoverageCardProps) {
  const { colors } = useTheme();
  const rows = MUSCLE_GROUPS.map((g) => ({ ...g, sets: sets[g.id] })).sort(
    (a, b) => b.sets - a.sets,
  );
  const missing = rows.filter((r) => r.sets === 0).map((r) => r.label);
  const anyTrained = rows.some((r) => r.sets > 0);

  return (
    <Card>
      <View style={styles.head}>
        <Text variant="heading" accessibilityRole="header">
          Muscle coverage
        </Text>
        <Text variant="eyebrow" color="textSecondary">
          Sets this week
        </Text>
      </View>

      {!anyTrained ? (
        <Text color="textSecondary">
          Finish a workout and the muscles you trained show up here.
        </Text>
      ) : null}

      <View style={styles.rows}>
        {rows.map((row) => (
          <View
            key={row.id}
            accessible
            accessibilityLabel={
              row.sets > 0
                ? `${row.label}: ${row.sets} ${row.sets === 1 ? 'set' : 'sets'}`
                : `${row.label}: not trained yet`
            }
            style={styles.row}
          >
            <Text variant="body" color={row.sets > 0 ? 'text' : 'warning'} style={styles.name}>
              {row.label}
            </Text>
            {row.sets > 0 ? (
              <View style={styles.bar}>
                <ProgressBar
                  value={row.sets}
                  goal={FULL_BAR_SETS}
                  accessibilityLabel={`${row.label} sets`}
                />
              </View>
            ) : (
              <View style={[styles.bar, styles.empty, { borderColor: colors.border }]} />
            )}
            <Text
              variant="label"
              color={row.sets > 0 ? 'text' : 'warning'}
              style={row.sets > 0 ? styles.count : styles.none}
            >
              {row.sets > 0 ? String(row.sets) : 'NOT YET'}
            </Text>
          </View>
        ))}
      </View>

      {anyTrained && missing.length > 0 ? (
        <View style={[styles.nudge, { backgroundColor: colors.surfaceAlt }]}>
          <Glyph name="flame" size={16} color={colors.musclePrimary} />
          <Text variant="caption" color="textSecondary" style={styles.nudgeText}>
            <Text variant="caption" style={styles.bold}>
              {joinList(missing)} {missing.length > 1 ? "haven't" : "hasn't"} been trained this
              week.
            </Text>{' '}
            Add a few sets to a day you already have planned.
          </Text>
        </View>
      ) : null}
      {anyTrained && missing.length === 0 ? (
        <Text color="success">Every muscle group is covered this week.</Text>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  rows: { gap: spacing.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 30 },
  name: { width: 84 },
  bar: { flex: 1 },
  empty: { height: 8, borderRadius: radius.pill, borderWidth: 1, borderStyle: 'dashed' },
  count: { width: 56, textAlign: 'right', fontWeight: '800' },
  none: { width: 56, textAlign: 'right', fontSize: 10, letterSpacing: 0.5 },
  nudge: {
    flexDirection: 'row',
    gap: spacing.sm + 2,
    padding: spacing.md,
    borderRadius: radius.md,
    alignItems: 'flex-start',
    marginTop: spacing.xs,
  },
  nudgeText: { flex: 1 },
  bold: { fontWeight: '700' },
});
