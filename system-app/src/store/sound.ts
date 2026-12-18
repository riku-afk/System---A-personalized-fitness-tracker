import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

/** AsyncStorage key for the sound choice. */
export const SOUND_STORAGE_KEY = 'system.sound.v1';

interface SoundState {
  /** Pip and reward sound effects. On by default; kept on this device, like the theme of a phone. */
  enabled: boolean;
  setEnabled: (value: boolean) => void;
}

export const useSoundStore = create<SoundState>()(
  persist(
    (set) => ({
      enabled: true,
      setEnabled: (enabled) => set({ enabled }),
    }),
    {
      name: SOUND_STORAGE_KEY,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({ enabled: s.enabled }),
      merge: (stored, current) => ({
        ...current,
        // Only an explicit "off" turns sound off; anything unreadable leaves it on.
        enabled: (stored as Partial<SoundState> | undefined)?.enabled !== false,
      }),
    },
  ),
);
