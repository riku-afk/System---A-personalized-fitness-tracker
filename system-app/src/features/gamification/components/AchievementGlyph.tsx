import { BundledImage } from '@/components/BundledImage';
import { StyleSheet, View } from 'react-native';

import { radius, useTheme } from '@/theme';

export const GLYPHS = {
  workouts: require('../../../../assets/system/achievements/workouts.png'),
  sets: require('../../../../assets/system/achievements/sets.png'),
  volume: require('../../../../assets/system/achievements/volume.png'),
  streak: require('../../../../assets/system/achievements/streak.png'),
  level: require('../../../../assets/system/achievements/level.png'),
  plan: require('../../../../assets/system/achievements/plan.png'),
  sunrise: require('../../../../assets/system/achievements/sunrise.png'),
} as const;

export type Glyph = keyof typeof GLYPHS;

/** Which glyph a badge uses, by id family: `workouts-10` and `first-workout` share one. */
export function glyphFor(id: string): Glyph {
  if (id === 'first-workout' || id.startsWith('workouts-')) return 'workouts';
  if (id.startsWith('sets-')) return 'sets';
  if (id.startsWith('volume-')) return 'volume';
  if (id.startsWith('streak-')) return 'streak';
  if (id.startsWith('level-')) return 'level';
  if (id === 'full-plan') return 'plan';
  if (id === 'early-bird') return 'sunrise';
  return 'workouts';
}

/**
 * Badge glyph on a rounded tile. Earned badges use the accent color, others the
 * muted one. Decorative: the badge's name and state are always next to it as text.
 */
export function AchievementGlyph({
  id,
  earned,
  size = 44,
}: {
  id: string;
  earned: boolean;
  size?: number;
}) {
  const { colors } = useTheme();
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.tile, { width: size, height: size, backgroundColor: colors.surfaceAlt }]}
    >
      <BundledImage
        source={GLYPHS[glyphFor(id)]}
        contentFit="contain"
        cachePolicy="memory-disk"
        tintColor={earned ? colors.primary : colors.textSecondary}
        style={{ width: size * 0.64, height: size * 0.64, opacity: earned ? 1 : 0.7 }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  tile: { borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
});
