import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { parseExperienceLevel, type ExperienceLevel } from '@/features/onboarding/experience';

/** AsyncStorage key for the "what best describes you" answers. */
export const ONBOARDING_STORAGE_KEY = 'system.onboarding.v1';

interface OnboardingState {
  /**
   * A profile was just created and the walkthrough has not been finished or skipped yet.
   * Set when someone registers, cleared by `finish`, so it survives closing the app halfway.
   */
  awaiting: boolean;
  /** What each account on this device said it is. Kept on the device, like the picture. */
  levelByUid: Record<string, ExperienceLevel>;
  begin: () => void;
  cancel: () => void;
  setLevel: (uid: string, level: ExperienceLevel) => void;
  /** The walkthrough is over (done or skipped). */
  finish: () => void;
  moveLevel: (from: string, to: string) => void;
  remove: (uid: string) => void;
}

export const useOnboardingStore = create<OnboardingState>()(
  persist(
    (set) => ({
      awaiting: false,
      levelByUid: {},
      begin: () => set({ awaiting: true }),
      cancel: () => set({ awaiting: false }),
      setLevel: (uid, level) => set((s) => ({ levelByUid: { ...s.levelByUid, [uid]: level } })),
      finish: () => set({ awaiting: false }),
      moveLevel: (from, to) =>
        set((s) => {
          const { [from]: level, ...rest } = s.levelByUid;
          if (!level) return s;
          return { levelByUid: to in rest ? rest : { ...rest, [to]: level } };
        }),
      remove: (uid) =>
        set((s) => {
          const { [uid]: _removed, ...rest } = s.levelByUid;
          return { levelByUid: rest };
        }),
    }),
    {
      name: ONBOARDING_STORAGE_KEY,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({ awaiting: s.awaiting, levelByUid: s.levelByUid }),
      // Ignore anything in storage that is not a level we know.
      merge: (stored, current) => {
        const saved = (stored ?? {}) as Partial<Pick<OnboardingState, 'awaiting' | 'levelByUid'>>;
        const levelByUid: Record<string, ExperienceLevel> = {};
        for (const [uid, stored] of Object.entries(saved.levelByUid ?? {})) {
          const level = parseExperienceLevel(stored);
          if (level) levelByUid[uid] = level;
        }
        return { ...current, awaiting: saved.awaiting === true, levelByUid };
      },
    },
  ),
);

/** False until the answers have been read from storage. */
export function useOnboardingHydrated(): boolean {
  return useSyncExternalStore(
    (onChange) => useOnboardingStore.persist.onFinishHydration(onChange),
    () => useOnboardingStore.persist.hasHydrated(),
    () => false,
  );
}

/** What the signed-in account said it is, if it said. */
export function useExperienceLevel(uid: string | undefined): ExperienceLevel | undefined {
  return useOnboardingStore((s) => (uid ? s.levelByUid[uid] : undefined));
}
