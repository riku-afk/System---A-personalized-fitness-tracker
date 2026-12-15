import type { User } from '@firebase/auth';
import { create } from 'zustand';

import type { AuthStatus, UserProfile } from '@/features/auth/types';

interface AuthState {
  /** Firebase has reported the initial auth state. */
  initialized: boolean;
  user: User | null;
  profile: UserProfile | null;
  /** The first `users/{uid}` snapshot for the current user has arrived. */
  profileLoaded: boolean;
  /** Email registration is in flight (account created, profile not yet written). */
  registering: boolean;
  /** Account deletion is in flight: the profile vanishes mid-way, which must not bounce the user to setup. */
  deletingAccount: boolean;
  /** Set when the profile could not be loaded. */
  error: string | null;
  /** Bumped to re-run the auth/profile subscriptions after a load error. */
  attempt: number;
  setUser: (user: User | null) => void;
  setProfile: (profile: UserProfile | null) => void;
  setRegistering: (registering: boolean) => void;
  setDeletingAccount: (deleting: boolean) => void;
  setError: (error: string | null) => void;
  retry: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  initialized: false,
  user: null,
  profile: null,
  profileLoaded: false,
  registering: false,
  deletingAccount: false,
  error: null,
  attempt: 0,
  setUser: (user) =>
    set({ initialized: true, user, profile: null, profileLoaded: false, error: null }),
  setProfile: (profile) => set({ profile, profileLoaded: true, error: null }),
  setRegistering: (registering) => set({ registering }),
  setDeletingAccount: (deletingAccount) => set({ deletingAccount }),
  setError: (error) => set({ error }),
  retry: () => set((s) => ({ error: null, profileLoaded: false, attempt: s.attempt + 1 })),
}));

type StatusInput = Pick<
  AuthState,
  'initialized' | 'user' | 'profile' | 'profileLoaded' | 'registering' | 'error'
> & { deletingAccount?: boolean };

/**
 * Where the auth gate should send the user:
 * signed out -> (auth), incomplete profile -> profile setup, otherwise -> (tabs).
 * While registering, the half-created account stays on the register screen.
 */
export function deriveAuthStatus(s: StatusInput): AuthStatus {
  if (!s.initialized) return 'loading';
  if (!s.user) return 'signedOut';
  if (s.profile?.profileComplete) return 'ready';
  // Mid-deletion the profile is already gone; stay put until the account itself is.
  if (s.deletingAccount) return 'ready';
  if (s.registering) return 'signedOut';
  if (s.error) return 'error';
  if (!s.profileLoaded) return 'loading';
  return 'needsProfile';
}

export function useAuthStatus(): AuthStatus {
  const initialized = useAuthStore((s) => s.initialized);
  const user = useAuthStore((s) => s.user);
  const profile = useAuthStore((s) => s.profile);
  const profileLoaded = useAuthStore((s) => s.profileLoaded);
  const registering = useAuthStore((s) => s.registering);
  const error = useAuthStore((s) => s.error);
  const deletingAccount = useAuthStore((s) => s.deletingAccount);
  return deriveAuthStatus({
    initialized,
    user,
    profile,
    profileLoaded,
    registering,
    error,
    deletingAccount,
  });
}
