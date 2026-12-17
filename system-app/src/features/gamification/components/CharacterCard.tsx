import { StyleSheet, View } from 'react-native';

import { Card, Text } from '@/components/ui';
import { ProgressBar } from '@/features/gamification/components/ProgressBar';
import type { CharacterStats } from '@/features/gamification/totals';
import { spacing, useTheme } from '@/theme';

/** A stat of 100 fills its bar; stats are not capped, the bar just stays full. */
const FULL_BAR = 100;

const ROWS = [
  { key: 'str', tag: 'STR', name: 'Strength', hint: 'Grows with the weight you lift.' },
  { key: 'end', tag: 'END', name: 'Endurance', hint: 'Grows with sets and time trained.' },
  {
    key: 'con',
    tag: 'CON',
    name: 'Consistency',
    hint: 'Grows with your streak and how often you show up.',
  },
] as const;

/** Strength, endurance and consistency, each with what makes it grow. */
export function CharacterCard({ stats }: { stats: CharacterStats }) {
  const { colors } = useTheme();
  return (
    <Card>
      <View style={styles.head}>
        <Text variant="heading" accessibilityRole="header">
          Character
        </Text>
        <Text variant="eyebrow" color="textSecondary">
          Lifetime
        </Text>
      </View>
      {ROWS.map((row, i) => (
        <View
          key={row.key}
          accessible
          accessibilityLabel={`${row.name}: ${stats[row.key]}. ${row.hint}`}
          style={[
            styles.row,
            i > 0 && { borderTopColor: colors.border, borderTopWidth: StyleSheet.hairlineWidth },
          ]}
        >
          <View style={styles.line}>
            <Text variant="eyebrow" color="textSecondary" style={styles.tag}>
              {row.tag}
            </Text>
            <View style={styles.bar}>
              <ProgressBar
                value={stats[row.key]}
                goal={FULL_BAR}
                accessibilityLabel={`${row.name} progress`}
              />
            </View>
            <Text variant="title" style={styles.value}>
              {stats[row.key]}
            </Text>
          </View>
          <Text variant="caption" color="textSecondary" style={styles.hint}>
            {row.hint}
          </Text>
        </View>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  row: { paddingVertical: spacing.sm + 2, gap: spacing.xs },
  line: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  tag: { width: 36 },
  bar: { flex: 1 },
  value: { minWidth: 36, textAlign: 'right', fontWeight: '800' },
  hint: { paddingLeft: 36 + spacing.md },
});
