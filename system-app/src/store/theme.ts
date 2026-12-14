import { Appearance } from 'react-native';
import { create } from 'zustand';

export type ThemeMode = 'system' | 'light' | 'dark';

interface ThemeState {
  mode: ThemeMode;
  setMode: (mode: ThemeMode) => void;
}

/**
 * Theme preference. Setting it overrides the OS color scheme app-wide through
 * `Appearance`, so `useColorScheme()` follows the choice automatically.
 * Persisting it (device + profile) is part of M6.
 */
export const useThemeStore = create<ThemeState>((set) => ({
  mode: 'system',
  setMode: (mode) => {
    Appearance.setColorScheme(mode === 'system' ? 'unspecified' : mode);
    set({ mode });
  },
}));
