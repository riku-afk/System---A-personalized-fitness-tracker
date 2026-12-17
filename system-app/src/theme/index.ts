import { useColorScheme } from 'react-native';

import { palettes, type ColorSchemeName, type Palette } from './tokens';

export * from './tokens';

export interface Theme {
  scheme: ColorSchemeName;
  colors: Palette;
}

/** Current palette, following the OS scheme or the user's override. */
export function useTheme(): Theme {
  const scheme: ColorSchemeName = useColorScheme() === 'dark' ? 'dark' : 'light';
  return { scheme, colors: palettes[scheme] };
}
export * from './fonts';
