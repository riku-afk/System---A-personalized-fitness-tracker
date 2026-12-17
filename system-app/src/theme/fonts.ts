import { JetBrainsMono_500Medium } from '@expo-google-fonts/jetbrains-mono/500Medium';
import { JetBrainsMono_700Bold } from '@expo-google-fonts/jetbrains-mono/700Bold';
import { SchibstedGrotesk_400Regular } from '@expo-google-fonts/schibsted-grotesk/400Regular';
import { SchibstedGrotesk_500Medium } from '@expo-google-fonts/schibsted-grotesk/500Medium';
import { SchibstedGrotesk_600SemiBold } from '@expo-google-fonts/schibsted-grotesk/600SemiBold';
import { SchibstedGrotesk_700Bold } from '@expo-google-fonts/schibsted-grotesk/700Bold';
import { SchibstedGrotesk_800ExtraBold } from '@expo-google-fonts/schibsted-grotesk/800ExtraBold';

/**
 * The app's two typefaces: Schibsted Grotesk for text and JetBrains Mono for small labels and
 * figures. React Native picks a custom font by family name, not by `fontWeight`, so every weight
 * is its own family here and `Text` turns a weight into the matching one (`fontFamilyFor`).
 */
export const FONT_ASSETS = {
  SchibstedGrotesk_400Regular,
  SchibstedGrotesk_500Medium,
  SchibstedGrotesk_600SemiBold,
  SchibstedGrotesk_700Bold,
  SchibstedGrotesk_800ExtraBold,
  JetBrainsMono_500Medium,
  JetBrainsMono_700Bold,
} as const;

export type FontFamily = keyof typeof FONT_ASSETS;

/** Families for places that cannot use `Text`, such as a `TextInput`. */
export const fontFamilies = {
  regular: 'SchibstedGrotesk_400Regular',
  medium: 'SchibstedGrotesk_500Medium',
  semibold: 'SchibstedGrotesk_600SemiBold',
  bold: 'SchibstedGrotesk_700Bold',
  extrabold: 'SchibstedGrotesk_800ExtraBold',
  mono: 'JetBrainsMono_500Medium',
  monoBold: 'JetBrainsMono_700Bold',
} as const satisfies Record<string, FontFamily>;

/** The text family for a CSS-style weight ("400", "600", 700, "bold"...). */
export function fontFamilyFor(weight: string | number | undefined): FontFamily {
  const value =
    weight === 'bold' ? 700 : weight === 'normal' || weight === undefined ? 400 : Number(weight);
  if (!Number.isFinite(value) || value <= 400) return fontFamilies.regular;
  if (value <= 500) return fontFamilies.medium;
  if (value <= 600) return fontFamilies.semibold;
  if (value <= 700) return fontFamilies.bold;
  return fontFamilies.extrabold;
}

/** True for the monospace families, which have only two weights and are chosen by name. */
export function isMonoFamily(family: string | undefined): boolean {
  return family !== undefined && family.startsWith('JetBrainsMono');
}
