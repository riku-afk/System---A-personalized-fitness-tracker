import { useEffect } from 'react';

import { authErrorMessage } from '@/features/auth/errors';
import { subscribeToSessions } from '@/features/sessions/api';
import { useSessionsStore } from '@/store/sessions';

/** Streams the signed-in user's recent workouts into the sessions store. Mount once under (tabs). */
export function useSessionsSubscription(uid: string | undefined): void {
  useEffect(() => {
    const { setSessions, setError, reset } = useSessionsStore.getState();
    reset();
    if (!uid) return;
    return subscribeToSessions(uid, setSessions, (error) => setError(authErrorMessage(error)));
  }, [uid]);
}
