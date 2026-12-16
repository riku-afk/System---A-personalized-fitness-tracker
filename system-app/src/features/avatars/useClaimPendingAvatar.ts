import { useEffect } from 'react';

import { useAvatarStore } from '@/store/avatar';

/** Once signed in, gives the picture chosen during sign-up to the new account. */
export function useClaimPendingAvatar(uid: string | undefined): void {
  const pending = useAvatarStore((s) => s.pending);
  const claim = useAvatarStore((s) => s.claimPending);
  useEffect(() => {
    if (uid && pending) claim(uid);
  }, [uid, pending, claim]);
}
