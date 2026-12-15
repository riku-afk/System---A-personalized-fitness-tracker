import { usePlanStore } from '@/store/plan';
import { useSessionStore } from '@/store/session';
import { useSessionsStore } from '@/store/sessions';
import { useSplitDraft } from '@/store/splitDraft';
import { useVotesStore } from '@/store/votes';

/**
 * Forgets the signed-in user's data held in memory. The workout in progress is
 * deliberately kept: it is stored per user on the device, hidden from other
 * accounts, and logging back in resumes it.
 */
export function resetUserStores(): void {
  usePlanStore.getState().reset();
  useSessionsStore.getState().reset();
  useVotesStore.getState().reset();
  useSplitDraft.getState().reset();
}

/** After deleting an account: its unfinished workout has nowhere left to be saved. */
export function clearActiveSessionFor(uid: string): void {
  const { session, clear } = useSessionStore.getState();
  if (session?.uid === uid) clear();
}
