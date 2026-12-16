import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { DEFAULT_AVATAR, isAvatarId, type AvatarId } from '@/features/avatars/avatars';

/** AsyncStorage key for the profile pictures chosen on this device. */
export const AVATAR_STORAGE_KEY = 'system.avatars.v1';

interface AvatarState {
  /** The picture each account on this device chose. */
  byUid: Record<string, AvatarId>;
  /**
   * The picture picked while signing up, before the account exists. It is handed to the
   * new account as soon as it is signed in (see `useClaimPendingAvatar`).
   */
  pending: AvatarId | null;
  setAvatar: (uid: string, id: AvatarId) => void;
  setPending: (id: AvatarId | null) => void;
  /** Gives the pending picture to `uid` unless that account already chose one. */
  claimPending: (uid: string) => void;
  remove: (uid: string) => void;
}

/**
 * Profile pictures live only on this device (there is no storage bucket to put them in), so
 * a new device starts from the default until the user picks again in Edit profile.
 */
export const useAvatarStore = create<AvatarState>()(
  persist(
    (set) => ({
      byUid: {},
      pending: null,
      setAvatar: (uid, id) => set((s) => ({ byUid: { ...s.byUid, [uid]: id } })),
      setPending: (pending) => set({ pending }),
      claimPending: (uid) =>
        set((s) => {
          if (!s.pending) return s;
          if (s.byUid[uid]) return { pending: null };
          return { byUid: { ...s.byUid, [uid]: s.pending }, pending: null };
        }),
      remove: (uid) =>
        set((s) => {
          const { [uid]: _removed, ...rest } = s.byUid;
          return { byUid: rest };
        }),
    }),
    {
      name: AVATAR_STORAGE_KEY,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({ byUid: s.byUid, pending: s.pending }),
      // Ignore anything in storage that is not a picture we know.
      merge: (stored, current) => {
        const saved = (stored ?? {}) as Partial<Pick<AvatarState, 'byUid' | 'pending'>>;
        const byUid = Object.fromEntries(
          Object.entries(saved.byUid ?? {}).filter(([, id]) => isAvatarId(id)),
        ) as Record<string, AvatarId>;
        return {
          ...current,
          byUid,
          pending: isAvatarId(saved.pending) ? saved.pending : null,
        };
      },
    },
  ),
);

/** The signed-in account's picture: its own choice, else the one picked at sign-up, else the default. */
export function useAvatarId(uid: string | undefined): AvatarId {
  const chosen = useAvatarStore((s) => (uid ? s.byUid[uid] : undefined));
  const pending = useAvatarStore((s) => s.pending);
  return chosen ?? pending ?? DEFAULT_AVATAR;
}
