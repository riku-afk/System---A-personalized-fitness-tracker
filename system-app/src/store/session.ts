import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { type ActiveSession } from '@/features/sessions/logic';

/** AsyncStorage key for the workout in progress. */
export const SESSION_STORAGE_KEY = 'system.activeSession.v1';

interface SessionState {
  /** The workout in progress, kept on the device so it survives the app closing. */
  session: ActiveSession | null;
  start: (session: ActiveSession) => void;
  /** Applies a pure update from `features/sessions/logic` to the running workout. */
  update: (change: (session: ActiveSession) => ActiveSession) => void;
  /** Clears the workout (after saving it, or when the user discards it). */
  clear: () => void;
}

export const useSessionStore = create<SessionState>()(
  persist(
    (set) => ({
      session: null,
      start: (session) => set({ session }),
      update: (change) =>
        set((state) => (state.session ? { session: change(state.session) } : state)),
      clear: () => set({ session: null }),
    }),
    {
      name: SESSION_STORAGE_KEY,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({ session: state.session }),
    },
  ),
);

/** The running workout if it belongs to this user (someone else's stays hidden, not deleted). */
export function selectActiveSession(uid: string | undefined) {
  return (state: SessionState): ActiveSession | null =>
    uid && state.session?.uid === uid ? state.session : null;
}

/** False until the saved workout has been read from storage. */
export function useSessionHydrated(): boolean {
  return useSyncExternalStore(
    (onChange) => useSessionStore.persist.onFinishHydration(onChange),
    () => useSessionStore.persist.hasHydrated(),
    () => false,
  );
}
