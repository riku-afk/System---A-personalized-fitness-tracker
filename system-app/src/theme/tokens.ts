/**
 * Design tokens. Screens and components take every color, spacing and radius
 * value from here (see CLAUDE.md), so light and dark mode stay in sync.
 */

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  pill: 999,
} as const;

/** Minimum touch target, per Apple HIG / Material guidelines. */
export const minTouchTarget = 48;
/** Smallest target for secondary controls such as chips and close buttons. */
export const compactTouchTarget = 44;

export const typography = {
  display: { fontSize: 32, lineHeight: 38, fontWeight: '800' },
  title: { fontSize: 24, lineHeight: 30, fontWeight: '700' },
  heading: { fontSize: 18, lineHeight: 24, fontWeight: '600' },
  body: { fontSize: 16, lineHeight: 22, fontWeight: '400' },
  label: { fontSize: 14, lineHeight: 18, fontWeight: '600' },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: '400' },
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
  background: '#F6F7FB',
  surface: '#FFFFFF',
  surfaceAlt: '#ECEEF5',
  border: '#D5D9E6',
  borderStrong: '#7A829A',
  text: '#0E1220',
  textSecondary: '#555C73',
  primary: '#2455D6',
  onPrimary: '#FFFFFF',
  danger: '#C62828',
  onDanger: '#FFFFFF',
  success: '#176B3A',
  warning: '#8C5A00',
  musclePrimary: '#FF8A1F',
  muscleSecondary: '#8ECFFF',
  onMuscle: '#0E1220',
  muscleIdle: '#C9CEDC',
  muscleHeat: ['#FFD9B3', '#FFB366', '#FF8A1F', '#D95F00'],
  overlay: 'rgba(14, 18, 32, 0.5)',
};

export const darkPalette: Palette = {
  background: '#0A0D18',
  surface: '#141929',
  surfaceAlt: '#1E2438',
  border: '#2C3350',
  borderStrong: '#6B7595',
  text: '#F1F3FA',
  textSecondary: '#A3AAC2',
  primary: '#6C9CFF',
  onPrimary: '#0A0D18',
  danger: '#FF7B7B',
  onDanger: '#0A0D18',
  success: '#5BD58B',
  warning: '#F2B84B',
  musclePrimary: '#FF9A3D',
  muscleSecondary: '#7CC4FF',
  onMuscle: '#0A0D18',
  muscleIdle: '#323A57',
  muscleHeat: ['#6B4A2A', '#A8642A', '#FF9A3D', '#FFC285'],
  overlay: 'rgba(0, 0, 0, 0.65)',
};

/** Palette entries that are a single color (excludes the heat ramp). */
export type PaletteColor = Exclude<keyof Palette, 'muscleHeat'>;

export type ColorSchemeName = 'light' | 'dark';

export const palettes: Record<ColorSchemeName, Palette> = {
  light: lightPalette,
  dark: darkPalette,
};
