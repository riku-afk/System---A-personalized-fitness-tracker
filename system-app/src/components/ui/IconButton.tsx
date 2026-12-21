import { StyleSheet, type PressableProps } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { PressableScale } from '@/components/ui/PressableScale';

import { minTouchTarget, radius, useTheme } from '@/theme';

/** Drawn with strokes (24 x 24 grid), so they take the text color of the button. */
const GLYPHS = {
  history: ['M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8', 'M3 3v5h5', 'M12 7v5l4 2'],
  back: ['m15 18-6-6 6-6'],
  list: ['M9 6.5h11', 'M9 12h11', 'M9 17.5h11', 'M4.5 6.5h.01', 'M4.5 12h.01', 'M4.5 17.5h.01'],
  plus: ['M12 5v14', 'M5 12h14'],
  down: ['m6 10 6 6 6-6'],
  help: [
    'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18',
    'M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3',
    'M12 17h.01',
  ],
} as const;

export type IconName = keyof typeof GLYPHS;

export interface IconButtonProps extends Omit<PressableProps, 'children'> {
  icon: IconName;
  /** What a screen reader says. Required: there is no visible text. */
  label: string;
  /** `outlined` is a small bordered square; `plain` is just the icon. */
  variant?: 'outlined' | 'plain';
  size?: number;
}

/** A 44 dp touch target with one icon in it, for toolbar actions such as History and Back. */
export function IconButton({
  icon,
  label,
  variant = 'outlined',
  size = 22,
  style,
  ...rest
}: IconButtonProps) {
  const { colors } = useTheme();
  const color = variant === 'outlined' ? colors.text : colors.primary;
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={4}
      style={(state) => [
        styles.base,
        variant === 'outlined' && {
          backgroundColor: colors.surfaceAlt,
          borderColor: colors.border,
          borderWidth: 1,
        },
        state.pressed && styles.pressed,
        typeof style === 'function' ? style(state) : style,
      ]}
      {...rest}
    >
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        {GLYPHS[icon].map((d) => (
          <Path
            key={d}
            d={d}
            stroke={color}
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ))}
      </Svg>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  base: {
    width: minTouchTarget,
    height: minTouchTarget,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.6 },
});
