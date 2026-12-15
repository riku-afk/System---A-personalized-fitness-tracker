import { StyleSheet, View } from 'react-native';

import { radius, useTheme } from '@/theme';

export interface ProgressBarProps {
  value: number;
  goal: number;
  accessibilityLabel: string;
  /** Fill colour. Defaults to the primary colour; quests use success when done. */
  tone?: 'primary' | 'success';
}

/** Thin horizontal bar for quests and badges. */
export function ProgressBar({
  value,
  goal,
  accessibilityLabel,
  tone = 'primary',
}: ProgressBarProps) {
  const { colors } = useTheme();
  const fraction = goal > 0 ? Math.min(1, Math.max(0, value / goal)) : 0;
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min: 0, max: goal, now: Math.min(value, goal) }}
      style={[styles.track, { backgroundColor: colors.surfaceAlt }]}
    >
      <View
        style={[
          styles.fill,
          {
            backgroundColor: tone === 'success' ? colors.success : colors.primary,
            width: `${Math.round(fraction * 100)}%`,
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  track: { height: 8, borderRadius: radius.pill, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.pill },
});
