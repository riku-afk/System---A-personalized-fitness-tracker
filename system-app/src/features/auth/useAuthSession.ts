import { useEffect } from 'react';

import { subscribeToAuth, subscribeToProfile } from '@/features/auth/api';
import { authErrorMessage } from '@/features/auth/errors';
import { useAuthStore } from '@/store/auth';

/**
 * Mirrors Firebase auth state and the signed-in user's profile into the auth
 * store. Mount once, in the root layout.
 */
export function useAuthSession(): void {
  const attempt = useAuthStore((s) => s.attempt);

  useEffect(() => {
    const { setUser, setProfile, setError } = useAuthStore.getState();
    let unsubscribeProfile: () => void = () => {};

    const unsubscribeAuth = subscribeToAuth((user) => {
      unsubscribeProfile();
      unsubscribeProfile = () => {};
      setUser(user);
      if (!user) return;
      unsubscribeProfile = subscribeToProfile(user.uid, setProfile, (error) =>
        setError(authErrorMessage(error)),
      );
    });

    return () => {
      unsubscribeAuth();
      unsubscribeProfile();
    };
  }, [attempt]);
}
