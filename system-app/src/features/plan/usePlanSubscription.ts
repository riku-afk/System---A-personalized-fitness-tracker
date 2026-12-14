import { useEffect } from 'react';

import { authErrorMessage } from '@/features/auth/errors';
import { subscribeToPlan } from '@/features/plan/api';
import { usePlanStore } from '@/store/plan';

/** Streams the signed-in user's weekly plan into the plan store. Mount once under (tabs). */
export function usePlanSubscription(uid: string | undefined): void {
  useEffect(() => {
    const { setPlan, setError, reset } = usePlanStore.getState();
    reset();
    if (!uid) return;
    return subscribeToPlan(uid, setPlan, (error) => setError(authErrorMessage(error)));
  }, [uid]);
}
