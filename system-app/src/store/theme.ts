import AsyncStorage from '@react-native-async-storage/async-storage';
import { Appearance } from 'react-native';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export type ThemeMode = 'system' | 'light' | 'dark';

/** AsyncStorage key for the theme choice on this device. */
export const THEME_STORAGE_KEY = 'system.theme.v1';

interface ThemeState {
  mode: ThemeMode;
  setMode: (mode: ThemeMode) => void;
}

/** Overrides the OS color scheme app-wide, so `useColorScheme()` follows the choice. */
function applyMode(mode: ThemeMode): void {
  Appearance.setColorScheme(mode === 'system' ? 'unspecified' : mode);
}

/**
 * Theme preference, kept on the device so the app opens in the right theme
 * before the profile has loaded. The signed-in user's choice is also saved to
 * their profile and applied from there (see features/settings/useThemeSync).
 */
export const useThemeStore = create<ThemeState>()(
  persist(
    (set) => ({
      mode: 'system',
      setMode: (mode) => {
        applyMode(mode);
        set({ mode });
      },
    }),
    {
      name: THEME_STORAGE_KEY,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({ mode: state.mode }),
      onRehydrateStorage: () => (state) => {
        if (state) applyMode(state.mode);
      },
    },
  ),
);
