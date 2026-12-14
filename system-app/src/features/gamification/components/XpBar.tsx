import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui';
import type { LevelProgress } from '@/features/gamification/levels';
import { radius, spacing, useTheme } from '@/theme';

export interface XpBarProps {
  progress: LevelProgress;
}

/** Level number and a bar showing how far through the current level the user is. */
export function XpBar({ progress }: XpBarProps) {
  const { colors } = useTheme();
  const { level, xpIntoLevel, xpForNext, fraction } = progress;
  const percent = Math.round(fraction * 100);

  return (
    <View style={styles.wrap}>
      <View style={styles.labels}>
        <Text variant="heading">Level {level}</Text>
        <Text variant="label" color="textSecondary">
          {xpIntoLevel} / {xpForNext} XP
        </Text>
      </View>
      <View
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel={`Level ${level} progress`}
        accessibilityValue={{ min: 0, max: xpForNext, now: xpIntoLevel }}
        style={[styles.track, { backgroundColor: colors.surfaceAlt }]}
      >
        <View style={[styles.fill, { backgroundColor: colors.primary, width: `${percent}%` }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm },
  labels: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  track: { height: 10, borderRadius: radius.pill, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.pill },
});
