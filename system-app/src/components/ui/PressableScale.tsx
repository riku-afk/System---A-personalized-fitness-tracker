import { useState } from 'react';
import {
  Pressable,
  type LayoutChangeEvent,
  type PressableProps,
  type PressableStateCallbackType,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { motion } from '@/theme/motion';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export interface PressableScaleProps extends Omit<PressableProps, 'style'> {
  /** Like Pressable: a style, or a function of the press state. */
  style?: StyleProp<ViewStyle> | ((state: PressableStateCallbackType) => StyleProp<ViewStyle>);
  /**
   * Size while pressed (1 is full size). Leave it out and it follows the width: wide rows and
   * cards shrink less (`motion.press.scaleWide`) than buttons and icons (`motion.press.scale`).
   */
  scaleTo?: number;
}

/**
 * A Pressable that shrinks a touch under the finger and eases back on release. The scale runs
 * on the UI thread and starts from wherever it is, so quick taps never wait on each other.
 */
export function PressableScale({
  style,
  scaleTo,
  onPressIn,
  onPressOut,
  onLayout,
  ...rest
}: PressableScaleProps) {
  // 0 = at rest, 1 = fully pressed.
  const pressed = useSharedValue(0);
  const width = useSharedValue(0);
  // Only tracked for a style function, so a plain style never re-renders on press.
  const [isPressed, setIsPressed] = useState(false);
  const styleFn = typeof style === 'function' ? style : null;

  const animated = useAnimatedStyle(() => {
    const target =
      scaleTo ??
      (width.value >= motion.press.wideFrom ? motion.press.scaleWide : motion.press.scale);
    return { transform: [{ scale: 1 - pressed.value * (1 - target) }] };
  });

  return (
    <AnimatedPressable
      {...rest}
      onLayout={(event: LayoutChangeEvent) => {
        width.set(event.nativeEvent.layout.width);
        onLayout?.(event);
      }}
      onPressIn={(event) => {
        if (styleFn) setIsPressed(true);
        pressed.set(
          withTiming(1, { duration: motion.press.inMs, easing: Easing.out(Easing.quad) }),
        );
        onPressIn?.(event);
      }}
      onPressOut={(event) => {
        if (styleFn) setIsPressed(false);
        pressed.set(
          withTiming(0, { duration: motion.press.outMs, easing: Easing.out(Easing.quad) }),
        );
        onPressOut?.(event);
      }}
      style={[styleFn ? styleFn({ pressed: isPressed, hovered: false }) : style, animated]}
    />
  );
}
