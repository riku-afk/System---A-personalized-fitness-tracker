import { useEffect, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Platform,
  StyleSheet,
  View,
  type DimensionValue,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { Card } from '@/components/ui/Card';
import { radius, spacing, useTheme } from '@/theme';

/** A softly pulsing placeholder block. Still, when the user has asked for less motion. */
export function Skeleton({
  width = '100%',
  height = 16,
  style,
}: {
  width?: DimensionValue;
  height?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  const [opacity] = useState(() => new Animated.Value(1));
  const [reduceMotion, setReduceMotion] = useState(true);

  useEffect(() => {
    let live = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => live && setReduceMotion(enabled))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, []);

  useEffect(() => {
    if (reduceMotion) {
      opacity.setValue(1);
      return;
    }
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 0.5,
          duration: 800,
          useNativeDriver: Platform.OS !== 'web',
        }),
        Animated.timing(opacity, {
          toValue: 1,
          duration: 800,
          useNativeDriver: Platform.OS !== 'web',
        }),
      ]),
    );
    animation.start();
    return () => animation.stop();
  }, [reduceMotion, opacity]);

  return (
    <Animated.View
      style={[{ width, height, opacity, backgroundColor: colors.surfaceAlt }, styles.block, style]}
    />
  );
}

/**
 * Placeholder for a card that is still loading. Screen readers hear `label`
 * ("Loading your plan") instead of a pile of empty blocks.
 */
export function LoadingCard({ label, lines = 3 }: { label: string; lines?: number }) {
  return (
    <Card
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityLiveRegion="polite"
    >
      <Skeleton width="45%" height={20} />
      {Array.from({ length: lines }, (_, i) => (
        <Skeleton key={i} width={i === lines - 1 ? '70%' : '100%'} />
      ))}
    </Card>
  );
}

/** A stack of loading cards for a list that is still loading. */
export function LoadingList({ label, count = 3 }: { label: string; count?: number }) {
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityLiveRegion="polite"
      style={styles.list}
    >
      {Array.from({ length: count }, (_, i) => (
        <Card key={i}>
          <Skeleton width="50%" height={20} />
          <Skeleton width="30%" height={12} />
        </Card>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  block: { borderRadius: radius.sm },
  list: { gap: spacing.lg },
});
