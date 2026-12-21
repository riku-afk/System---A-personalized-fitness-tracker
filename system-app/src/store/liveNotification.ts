import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { DEFAULT_REST_SECONDS } from '@/features/sessions/logic';

/** AsyncStorage key for the live workout notification's settings. */
export const LIVE_NOTIFICATION_STORAGE_KEY = 'system.liveNotification.v1';

interface LiveNotificationState {
  /** Show the workout and rest notifications while a workout is running. On by default. */
  enabled: boolean;
  /**
   * The rest length the user chose in Settings. It lives here (on the device) because a
   * notification action can run while the app is closed, when the profile is not loaded.
   */
  restSeconds: number;
  setEnabled: (value: boolean) => void;
  setRestSeconds: (value: number) => void;
}

export const useLiveNotificationStore = create<LiveNotificationState>()(
  persist(
    (set) => ({
      enabled: true,
      restSeconds: DEFAULT_REST_SECONDS,
      setEnabled: (enabled) => set({ enabled }),
      setRestSeconds: (restSeconds) =>
        set((s) => (s.restSeconds === restSeconds ? s : { restSeconds })),
    }),
    {
      name: LIVE_NOTIFICATION_STORAGE_KEY,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({ enabled: s.enabled, restSeconds: s.restSeconds }),
      merge: (stored, current) => {
        const saved = stored as Partial<LiveNotificationState> | undefined;
        return {
          ...current,
          enabled: saved?.enabled !== false,
          restSeconds:
            typeof saved?.restSeconds === 'number' && saved.restSeconds > 0
              ? saved.restSeconds
              : current.restSeconds,
        };
      },
    },
  ),
);
