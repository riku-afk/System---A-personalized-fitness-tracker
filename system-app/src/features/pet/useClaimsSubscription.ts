import { useEffect } from 'react';

import { authErrorMessage } from '@/features/auth/errors';
import { subscribeToClaims } from '@/features/pet/api';
import { useClaimsStore } from '@/store/claims';

/** Streams which quest rewards were already collected. Mount once under (tabs). */
export function useClaimsSubscription(uid: string | undefined): void {
  useEffect(() => {
    useClaimsStore.getState().reset();
    if (!uid) return;
    return subscribeToClaims(
      uid,
      (claimed) => useClaimsStore.getState().setClaimed(claimed),
      // Without the list every reward would look unclaimed; the rules still stop a second claim.
      (error) => console.warn('Could not read claimed rewards', authErrorMessage(error)),
    );
  }, [uid]);
}
