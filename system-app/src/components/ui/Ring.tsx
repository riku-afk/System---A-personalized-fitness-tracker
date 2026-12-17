import type { ReactNode } from 'react';
import { StyleSheet, View, type ViewProps } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { useTheme } from '@/theme';

export interface RingProps extends ViewProps {
  /** Outer diameter in dp. */
  size: number;
  /** Ring thickness in dp. */
  stroke: number;
  /** 0 to 1. */
  fraction: number;
  /** Fill colour; defaults to the primary colour. */
  color?: string;
  /** Unfilled part; defaults to the muted surface. */
  trackColor?: string;
  /** Drawn in the middle, e.g. a level number. */
  children?: ReactNode;
}

/** A circular progress ring that starts at 12 o'clock. Pass accessibility props to describe it. */
export function Ring({
  size,
  stroke,
  fraction,
  color,
  trackColor,
  children,
  style,
  ...rest
}: RingProps) {
  const { colors } = useTheme();
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const f = Number.isFinite(fraction) ? Math.min(1, Math.max(0, fraction)) : 0;
  const mid = size / 2;

  return (
    <View style={[styles.box, { width: size, height: size }, style]} {...rest}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Circle
          cx={mid}
          cy={mid}
          r={r}
          strokeWidth={stroke}
          fill="none"
          stroke={trackColor ?? colors.surfaceAlt}
        />
        {f > 0 ? (
          <Circle
            cx={mid}
            cy={mid}
            r={r}
            strokeWidth={stroke}
            fill="none"
            stroke={color ?? colors.primary}
            strokeLinecap="round"
            strokeDasharray={[c, c]}
            strokeDashoffset={c * (1 - f)}
            transform={`rotate(-90 ${mid} ${mid})`}
          />
        ) : null}
      </Svg>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({ box: { alignItems: 'center', justifyContent: 'center' } });
