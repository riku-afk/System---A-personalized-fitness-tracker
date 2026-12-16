import type { User } from '@firebase/auth';
import { useEffect, useState } from 'react';

import { subscribeToAuth, subscribeToProfile } from '@/features/auth/api';
import { authErrorMessage } from '@/features/auth/errors';
import { GUEST_USER } from '@/features/guest/guestUser';
import { useAuthStore } from '@/store/auth';
import { useGuestHydrated, useGuestStore } from '@/store/guest';

/**
 * Mirrors who is using the app, and their profile, into the auth store. Mount once, in the
 * root layout. That is the Firebase user when someone is signed in, otherwise the local
 * guest account when the user chose "Continue as guest".
 */
export function useAuthSession(): void {
  const attempt = useAuthStore((s) => s.attempt);
  const guestReady = useGuestHydrated();
  const guestActive = useGuestStore((s) => s.active);
  // Connecting an account: a Firebase user exists but the guest is still being moved over.
  const upgrading = useGuestStore((s) => s.upgrading);
  // `undefined` until Firebase has reported the initial auth state.
  const [firebaseUser, setFirebaseUser] = useState<User | null | undefined>(undefined);

  useEffect(() => subscribeToAuth(setFirebaseUser), [attempt]);

  const waiting = firebaseUser === undefined || !guestReady;
  const user = waiting
    ? undefined
    : guestActive && (firebaseUser === null || upgrading)
      ? GUEST_USER
      : firebaseUser;

  useEffect(() => {
    if (user === undefined) return;
    const { setUser, setProfile, setError } = useAuthStore.getState();
    setUser(user);
    if (!user) return;
    return subscribeToProfile(user.uid, setProfile, (error) => setError(authErrorMessage(error)));
  }, [user, attempt]);
}
