import { useClaimsStore } from '@/store/claims';
import { useOutboxStore } from '@/features/sync/outbox';
import { usePlanStore } from '@/store/plan';
import { useSessionStore } from '@/store/session';
import { useSessionsStore } from '@/store/sessions';
import { useSplitDraft } from '@/store/splitDraft';
import { useVotesStore } from '@/store/votes';

/**
 * Forgets the signed-in user's data held in memory. The workout in progress is
 * deliberately kept, and so are workouts waiting to sync (the outbox): both are stored
 * per user on the device, hidden from other accounts, and logging back in resumes them.
 */
export function resetUserStores(): void {
  usePlanStore.getState().reset();
  useSessionsStore.getState().reset();
  useClaimsStore.getState().reset();
  useVotesStore.getState().reset();
  useSplitDraft.getState().reset();
}

/**
 * After deleting an account: its unfinished workout and any workouts still waiting to sync
 * have nowhere left to be saved.
 */
export function clearActiveSessionFor(uid: string): void {
  const { session, clear } = useSessionStore.getState();
  if (session?.uid === uid) clear();
  useOutboxStore.getState().removeForUser(uid);
}
