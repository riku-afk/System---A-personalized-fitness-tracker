import { useEffect } from 'react';
import { type ViewProps } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

export interface RiseInProps extends ViewProps {
  /** How far below its place it starts, in dp. */
  rise: number;
  /** How long the fade and rise take, in milliseconds. */
  ms: number;
  /** Wait this long before starting, in milliseconds (stagger a list by position). */
  delay?: number;
}

/**
 * Fades in while rising into place, once, when it mounts. Opacity and translate only, driven on
 * the UI thread, so the layout never moves while it plays. "Reduce motion" shows it at once.
 */
export function RiseIn({ rise, ms, delay = 0, style, ...rest }: RiseInProps) {
  const t = useSharedValue(0);

  useEffect(() => {
    t.value = withDelay(delay, withTiming(1, { duration: ms, easing: Easing.out(Easing.cubic) }));
  }, [t, delay, ms]);

  const animated = useAnimatedStyle(() => ({
    opacity: t.value,
    transform: [{ translateY: (1 - t.value) * rise }],
  }));

  return <Animated.View {...rest} style={[style, animated]} />;
}
