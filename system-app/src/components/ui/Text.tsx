import { Text as RNText, type TextProps as RNTextProps } from 'react-native';

import { typography, useTheme, type PaletteColor, type TypographyVariant } from '@/theme';

export interface TextProps extends RNTextProps {
  variant?: TypographyVariant;
  color?: PaletteColor;
}

export function Text({ variant = 'body', color = 'text', style, ...rest }: TextProps) {
  const { colors } = useTheme();
  return (
    <RNText
      style={[typography[variant], { color: colors[color], fontVariant: ['tabular-nums'] }, style]}
      {...rest}
    />
  );
}
