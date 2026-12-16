import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

/** AsyncStorage key for Pip's motion choice. */
export const PET_MOTION_STORAGE_KEY = 'system.petMotion.v1';

interface PetMotionState {
  /**
   * Pip keeps moving even though the phone asks for less motion. Off by default, so the phone's
   * setting is followed; the Pip screen offers the switch, because a phone with "reduce motion"
   * on makes Pip look broken.
   */
  alwaysAnimate: boolean;
  setAlwaysAnimate: (value: boolean) => void;
}

export const usePetMotionStore = create<PetMotionState>()(
  persist(
    (set) => ({
      alwaysAnimate: false,
      setAlwaysAnimate: (alwaysAnimate) => set({ alwaysAnimate }),
    }),
    {
      name: PET_MOTION_STORAGE_KEY,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({ alwaysAnimate: s.alwaysAnimate }),
      merge: (stored, current) => ({
        ...current,
        alwaysAnimate: (stored as Partial<PetMotionState> | undefined)?.alwaysAnimate === true,
      }),
    },
  ),
);
