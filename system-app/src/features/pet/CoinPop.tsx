import { BundledImage } from '@/components/BundledImage';
import { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import Animated, {
  Easing,
  ReduceMotion,
  ReducedMotionConfig,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { Text } from '@/components/ui';
import { useReduceMotion } from '@/features/pet/useReduceMotion';
import { usePetMotionStore } from '@/store/petMotion';
import { spacing } from '@/theme';
import { petArt } from '../../../assets/system/pet';

/**
 * A coin that flips and a "+15" or "-10" that floats up and fades. A new `id` plays it again.
 * With "reduce motion" the coin stays still and the text only fades.
 */
export function CoinPop({ id, text }: { id: number; text: string }) {
  const reduceMotion = useReduceMotion();
  const alwaysAnimate = usePetMotionStore((s) => s.alwaysAnimate);
  const t = useSharedValue(0);

  useEffect(() => {
    if (id === 0) return;
    t.value = 0;
    t.value = withTiming(1, {
      duration: reduceMotion ? 1200 : 1400,
      easing: Easing.out(Easing.cubic),
      // The fade is what "less motion" leaves, so keep it even when Reanimated would skip it.
      reduceMotion: ReduceMotion.Never,
    });
  }, [id, reduceMotion, t]);

  const style = useAnimatedStyle(() => ({
    opacity:
      t.value <= 0 ? 0 : t.value < 0.15 ? t.value / 0.15 : t.value > 0.7 ? (1 - t.value) / 0.3 : 1,
    transform: [{ translateY: reduceMotion ? 0 : -t.value * 24 }],
  }));
  const coinStyle = useAnimatedStyle(() => ({
    // Spins about its vertical axis three times, like a flipped coin.
    transform: [{ scaleX: reduceMotion ? 1 : Math.cos(t.value * Math.PI * 6) }],
  }));

  if (id === 0) return null;
  return (
    <Animated.View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no"
      style={[styles.wrap, style]}
    >
      {alwaysAnimate ? <ReducedMotionConfig mode={ReduceMotion.Never} /> : null}
      <Animated.View style={coinStyle}>
        <BundledImage source={petArt.currency.coin} style={styles.coin} contentFit="contain" />
      </Animated.View>
      <Text variant="heading">{text}</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    right: spacing.lg,
    top: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  coin: { width: 28, height: 28 },
});
