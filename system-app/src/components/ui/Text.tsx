import {
  StyleSheet,
  Text as RNText,
  type StyleProp,
  type TextProps as RNTextProps,
  type TextStyle,
} from 'react-native';

import {
  fontFamilyFor,
  typography,
  useTheme,
  type PaletteColor,
  type TypographyVariant,
} from '@/theme';

export interface TextProps extends RNTextProps {
  variant?: TypographyVariant;
  color?: PaletteColor;
}

/**
 * App text. The variant gives the size and weight; the typeface follows the weight (a custom
 * font is chosen by family name in React Native, so `fontWeight` alone would not change it).
 * A `fontFamily` in `style` wins, for the monospace labels.
 */
export function Text({ variant = 'body', color = 'text', style, ...rest }: TextProps) {
  const { colors } = useTheme();
  const base: StyleProp<TextStyle> = [
    typography[variant],
    { color: colors[color], fontVariant: ['tabular-nums'] as const },
    style,
  ];
  const { fontFamily, fontWeight } = StyleSheet.flatten(base) ?? {};
  const family = fontFamily ?? fontFamilyFor(fontWeight);
  // A family already has its weight; asking for one on top would thicken it a second time.
  return <RNText style={[base, { fontFamily: family, fontWeight: undefined }]} {...rest} />;
}
