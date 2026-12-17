/**
 * Design tokens. Screens and components take every color, spacing and radius
 * value from here (see CLAUDE.md), so light and dark mode stay in sync.
 */

import { fontFamilies } from './fonts';

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  /** Screen gutter at 360 dp and wider. Narrower phones use `lg`. */
  screen: 20,
  xl: 24,
  xxl: 32,
  xxxl: 48,
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  /** Cards and the lime feature panel (Today, level). */
  card: 20,
  feature: 20,
  xl: 24,
  pill: 999,
} as const;

/** Minimum touch target, per Apple HIG / Material guidelines. */
export const minTouchTarget = 48;
/** Smallest target for secondary controls such as chips and close buttons. */
export const compactTouchTarget = 44;

export const typography = {
  display: { fontSize: 32, lineHeight: 38, fontWeight: '800', letterSpacing: -0.96 },
  title: { fontSize: 24, lineHeight: 30, fontWeight: '700', letterSpacing: -0.5 },
  heading: { fontSize: 18, lineHeight: 24, fontWeight: '600', letterSpacing: -0.2 },
  body: { fontSize: 16, lineHeight: 22, fontWeight: '400' },
  label: { fontSize: 14, lineHeight: 18, fontWeight: '600' },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: '400' },
  /** Small uppercase label above a title or number: "THURSDAY · 10 DECEMBER". */
  eyebrow: {
    fontSize: 11,
    lineHeight: 16,
    fontWeight: '700',
    letterSpacing: 1,
    textTransform: 'uppercase',
    fontFamily: fontFamilies.monoBold,
  },
} as const;

/**
 * The lime feature panel (Today, level) looks the same in both themes, so its
 * colors live here rather than in the palette.
 */
export const featurePanel = {
  background: '#D9F76D',
  text: '#17210D',
  textSecondary: '#344621',
  /** Button on the panel. */
  action: '#17210D',
  onAction: '#F4F8EB',
} as const;

export type TypographyVariant = keyof typeof typography;

export interface Palette {
  background: string;
  surface: string;
  surfaceAlt: string;
  border: string;
  /** Outlines of form controls (inputs, checkboxes). At least 3:1 against every surface. */
  borderStrong: string;
  text: string;
  textSecondary: string;
  primary: string;
  /** A faint wash of `primary`, for selected rows, earned badges and active tab pills. */
  primarySoft: string;
  onPrimary: string;
  danger: string;
  onDanger: string;
  success: string;
  warning: string;
  /** Anatomy map: primary muscles for the selected day. */
  musclePrimary: string;
  /** Anatomy map: secondary muscles for the selected day. */
  muscleSecondary: string;
  /** Text and icons drawn on top of the muscle colors (dark in both schemes). */
  onMuscle: string;
  /** Anatomy map: muscles that are not targeted. */
  muscleIdle: string;
  /** Anatomy map, weekly view: shades for 1, 2, 3 and 4+ sessions that week. */
  muscleHeat: readonly [string, string, string, string];
  overlay: string;
}

export const lightPalette: Palette = {
  background: '#F4F5EF',
  surface: '#FFFFFF',
  surfaceAlt: '#E9EDE3',
  border: '#D2DACD',
  borderStrong: '#748171',
  text: '#182319',
  textSecondary: '#4D5E50',
  primary: '#345518',
  primarySoft: 'rgba(52, 85, 24, 0.10)',
  onPrimary: '#FFFFFF',
  danger: '#A42622',
  onDanger: '#FFFFFF',
  success: '#2D693B',
  warning: '#78510B',
  musclePrimary: '#FF8A1F',
  muscleSecondary: '#8ECFFF',
  onMuscle: '#101713',
  muscleIdle: '#D6DED4',
  muscleHeat: ['#FFD9B3', '#FFB366', '#FF8A1F', '#D95F00'],
  overlay: 'rgba(16, 23, 19, 0.5)',
};

export const darkPalette: Palette = {
  background: '#101713',
  surface: '#18211A',
  surfaceAlt: '#232E25',
  border: '#354137',
  borderStrong: '#768577',
  text: '#F2F5EB',
  textSecondary: '#AAB7AA',
  primary: '#D9F76D',
  primarySoft: 'rgba(217, 247, 109, 0.12)',
  onPrimary: '#17210D',
  danger: '#FF918A',
  onDanger: '#22100E',
  success: '#9ADD9D',
  warning: '#F1C478',
  musclePrimary: '#FF9A3D',
  muscleSecondary: '#7CC4FF',
  onMuscle: '#101713',
  muscleIdle: '#354137',
  muscleHeat: ['#79522E', '#BB6C2A', '#FF9A3D', '#FFC285'],
  overlay: 'rgba(0, 0, 0, 0.65)',
};

/** Palette entries that are a single color (excludes the heat ramp). */
export type PaletteColor = Exclude<keyof Palette, 'muscleHeat'>;

export type ColorSchemeName = 'light' | 'dark';

export const palettes: Record<ColorSchemeName, Palette> = {
  light: lightPalette,
  dark: darkPalette,
};
