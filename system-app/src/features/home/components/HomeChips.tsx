import { BundledImage } from '@/components/BundledImage';
import { StyleSheet, View } from 'react-native';

import { Glyph, Ring, Text } from '@/components/ui';
import type { LevelProgress } from '@/features/gamification/levels';
import { compactTouchTarget, radius, spacing, useTheme } from '@/theme';
import { petArt } from '../../../../assets/system/pet';
import { PressableScale } from '@/components/ui/PressableScale';

export interface HomeChipsProps {
  progress: LevelProgress;
  streak: number;
  /** Null until Pip has hatched: coins are for Pip, so there is nothing to show yet. */
  coins: number | null;
  onOpenProgress: () => void;
  onOpenPip: () => void;
}

/** Level, streak and coins under the greeting. Level opens Progress, coins open Pip. */
export function HomeChips({ progress, streak, coins, onOpenProgress, onOpenPip }: HomeChipsProps) {
  const { colors } = useTheme();
  const chip = [styles.chip, { backgroundColor: colors.surface, borderColor: colors.border }];

  return (
    <View style={styles.row}>
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel={`Level ${progress.level}. Open progress`}
        onPress={onOpenProgress}
        hitSlop={6}
        style={chip}
      >
        <Ring size={22} stroke={3.5} fraction={progress.fraction} />
        <Text variant="label">Lv {progress.level}</Text>
      </PressableScale>

      <View accessible accessibilityLabel={`${streak} day streak`} style={chip}>
        <Glyph name="flame" size={16} color={colors.musclePrimary} />
        <Text variant="label">{streak} day streak</Text>
      </View>

      {coins !== null ? (
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel={`${coins} coins. Open Pip`}
          onPress={onOpenPip}
          hitSlop={6}
          style={chip}
        >
          <BundledImage
            source={petArt.currency.coin}
            style={styles.coin}
            contentFit="contain"
            accessibilityIgnoresInvertColors
          />
          <Text variant="label">{coins}</Text>
        </PressableScale>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    minHeight: compactTouchTarget - 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm - 2,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  coin: { width: 18, height: 18 },
});
