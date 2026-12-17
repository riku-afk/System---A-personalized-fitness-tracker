import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui';
import type { BodyRegion } from '@/features/sessions/stats';
import { radius, spacing, useTheme } from '@/theme';

const BAR_HEIGHT = 12;

export interface UpperLowerSplitProps {
  /** Finished sets this week by body region. */
  sets: Record<BodyRegion, number>;
}

/**
 * Two bars, upper and lower body, scaled against the larger of the two so the
 * balance between them is easy to see. Core sets are only mentioned underneath.
 */
export function UpperLowerSplit({ sets }: UpperLowerSplitProps) {
  const { colors } = useTheme();
  const max = Math.max(1, sets.upper, sets.lower);
  const rows = [
    { key: 'upper', label: 'Upper', value: sets.upper, color: colors.primary },
    { key: 'lower', label: 'Lower', value: sets.lower, color: colors.musclePrimary },
  ] as const;
  const unit = (n: number) => (n === 1 ? 'set' : 'sets');

  const summary =
    `Upper body: ${sets.upper} ${unit(sets.upper)}, lower body: ${sets.lower} ${unit(sets.lower)}` +
    (sets.core > 0 ? `, core: ${sets.core} ${unit(sets.core)}` : '');

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={`Sets this week. ${summary}`}
      style={styles.root}
    >
      {rows.map((row) => (
        <View key={row.key} style={styles.row}>
          <Text variant="label" style={styles.label}>
            {row.label}
          </Text>
          <View style={[styles.track, { backgroundColor: colors.surfaceAlt }]}>
            <View
              style={[
                styles.fill,
                { width: `${(row.value / max) * 100}%`, backgroundColor: row.color },
              ]}
            />
          </View>
          <Text variant="label" style={styles.count}>
            {row.value}
          </Text>
        </View>
      ))}
      {sets.core > 0 ? (
        <Text variant="caption" color="textSecondary">
          Plus {sets.core} core {unit(sets.core)}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  label: { width: 48 },
  track: { flex: 1, height: BAR_HEIGHT, borderRadius: radius.pill, overflow: 'hidden' },
  fill: { height: BAR_HEIGHT, borderRadius: radius.pill },
  count: { minWidth: 28, textAlign: 'right' },
});
