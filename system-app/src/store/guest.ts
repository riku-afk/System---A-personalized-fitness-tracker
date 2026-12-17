import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { petFromData } from '@/features/pet/pet';
import type { UserProfile } from '@/features/auth/types';
import { emptyWeekPlan, type WeekPlan } from '@/features/plan/anatomy';
import type { Session } from '@/features/sessions/logic';
import type { DayKey } from '@/lib/dates';
import type { PlanDay } from '@/lib/schemas';

/** AsyncStorage key for the guest account. It never expires: only the user can remove it. */
export const GUEST_STORAGE_KEY = 'system.guest.v1';

/** The guest's profile as stored: the birthday is an ISO string so it survives JSON. */
export type GuestProfile = Omit<UserProfile, 'uid' | 'email' | 'birthday' | 'profileComplete'> & {
  birthday: string;
  createdAt: number;
};

export interface GuestBackup {
  id: string;
  source: string;
  /** Epoch ms. */
  createdAt: number;
  days: Record<DayKey, PlanDay | null>;
}

interface GuestState {
  /** The user chose "Continue as guest" and has not left or erased it. */
  active: boolean;
  profile: GuestProfile | null;
  plan: WeekPlan;
  /** Finished workouts, newest first. */
  sessions: Session[];
  /** Saved copies of earlier plans, newest first. */
  backups: GuestBackup[];
  /** Quest rewards already collected: claim id -> coins. */
  claims: Record<string, number>;
  /** Connecting to an account is in progress; the app keeps showing the guest meanwhile. Not stored. */
  upgrading: boolean;

  start: () => void;
  /** Back to the login screen without a profile (nothing to lose yet). */
  leave: () => void;
  setProfile: (profile: GuestProfile) => void;
  patchProfile: (patch: Partial<GuestProfile>) => void;
  setPlan: (plan: WeekPlan) => void;
  setPlanDay: (day: DayKey, value: PlanDay | null) => void;
  addSession: (session: Session) => void;
  removeSession: (id: string) => void;
  setBackups: (backups: GuestBackup[]) => void;
  addClaim: (id: string, coins: number) => void;
  /** Removes every trace of the guest account from this phone. */
  setUpgrading: (upgrading: boolean) => void;
  erase: () => void;
}

const byNewest = (a: Session, b: Session) => b.startedAt - a.startedAt;

const blank = () => ({
  active: false,
  profile: null,
  plan: emptyWeekPlan(),
  sessions: [] as Session[],
  backups: [] as GuestBackup[],
  claims: {} as Record<string, number>,
  upgrading: false,
});

/**
 * The guest account: profile, plan, history, achievements and settings, all on this phone.
 * Persisted without any expiry, so it stays for as long as the user wants it.
 */
export const useGuestStore = create<GuestState>()(
  persist(
    (set) => ({
      ...blank(),
      start: () => set({ active: true }),
      leave: () => set((s) => (s.profile ? s : { ...blank() })),
      setProfile: (profile) => set({ profile, active: true }),
      patchProfile: (patch) =>
        set((s) => (s.profile ? { profile: { ...s.profile, ...patch } } : s)),
      setPlan: (plan) => set({ plan }),
      setPlanDay: (day, value) => set((s) => ({ plan: { ...s.plan, [day]: value } })),
      addSession: (session) =>
        set((s) => ({
          sessions: [session, ...s.sessions.filter((x) => x.id !== session.id)].sort(byNewest),
        })),
      removeSession: (id) => set((s) => ({ sessions: s.sessions.filter((x) => x.id !== id) })),
      setBackups: (backups) => set({ backups }),
      addClaim: (id, coins) => set((s) => ({ claims: { ...s.claims, [id]: coins } })),
      setUpgrading: (upgrading) => set({ upgrading }),
      erase: () => set({ ...blank() }),
    }),
    {
      name: GUEST_STORAGE_KEY,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({
        active: s.active,
        profile: s.profile,
        plan: s.plan,
        sessions: s.sessions,
        backups: s.backups,
        claims: s.claims,
      }),
      // A plan saved by an older build may lack a day: fill it in rather than crash.
      merge: (stored, current) => {
        const saved = (stored ?? {}) as Partial<GuestState>;
        return {
          ...current,
          ...saved,
          plan: { ...emptyWeekPlan(), ...(saved.plan ?? {}) },
          sessions: saved.sessions ?? [],
          backups: saved.backups ?? [],
          claims: saved.claims ?? {},
          // A profile saved before coins and Pip existed has neither yet.
          profile: saved.profile
            ? {
                ...saved.profile,
                coins: saved.profile.coins ?? 0,
                lastRewardDay: saved.profile.lastRewardDay ?? 0,
                pet: petFromData(saved.profile.pet),
              }
            : null,
        };
      },
    },
  ),
);

/** False until the guest account has been read from storage. */
export function useGuestHydrated(): boolean {
  return useSyncExternalStore(
    (onChange) => useGuestStore.persist.onFinishHydration(onChange),
    () => useGuestStore.persist.hasHydrated(),
    () => false,
  );
}
