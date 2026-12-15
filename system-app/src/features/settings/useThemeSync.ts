import { useEffect } from 'react';

import type { ThemePreference } from '@/features/auth/types';
import { useThemeStore } from '@/store/theme';

/**
 * Applies the theme saved on the user's profile, so a new device (or a change
 * made elsewhere) picks it up. The local choice is written to the profile by
 * the Settings screen, so the two stay in step.
 */
export function useThemeSync(theme: ThemePreference | undefined): void {
  useEffect(() => {
    if (theme && theme !== useThemeStore.getState().mode) useThemeStore.getState().setMode(theme);
  }, [theme]);
}
