import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { buildSessionContent, type ActiveSession, type Session } from '@/features/sessions/logic';

/** AsyncStorage key for workouts that are finished but not yet in Firestore. */
export const OUTBOX_STORAGE_KEY = 'system.outbox.v1';

/** A finished workout waiting to be written to Firestore. */
export interface PendingWorkout {
  /** The workout's own id: the Firestore document id, so a retry never duplicates it. */
  id: string;
  uid: string;
  /** The workout exactly as it was when the user finished it. */
  session: ActiveSession;
  /** When the user finished it, epoch ms. */
  finishedAt: number;
  /** Failed attempts so far. */
  attempts: number;
  /** The last failure code, or null. Shown to the user, never used to drop the workout. */
  lastError: string | null;
  /** Background retries wait until this time (epoch ms). A manual sync ignores it. */
  nextAttemptAt: number;
}

interface OutboxState {
  jobs: PendingWorkout[];
  /** Adds a workout. Adding the same id again changes nothing. */
  enqueue: (job: Pick<PendingWorkout, 'id' | 'uid' | 'session' | 'finishedAt'>) => void;
  /** Only call this once Firestore has the workout, or the user chose to delete it. */
  remove: (id: string) => void;
  recordFailure: (id: string, error: string, retryAt: number) => void;
  /** Drops everything queued for an account that no longer exists. */
  removeForUser: (uid: string) => void;
}

/**
 * Workouts the user has finished but Firestore has not confirmed yet. Kept on the
 * device and only removed after the server has the workout, so going offline,
 * a failed save or closing the app never loses one.
 */
export const useOutboxStore = create<OutboxState>()(
  persist(
    (set) => ({
      jobs: [],
      enqueue: (job) =>
        set((state) =>
          state.jobs.some((j) => j.id === job.id)
            ? state
            : {
                jobs: [...state.jobs, { ...job, attempts: 0, lastError: null, nextAttemptAt: 0 }],
              },
        ),
      remove: (id) => set((state) => ({ jobs: state.jobs.filter((j) => j.id !== id) })),
      recordFailure: (id, error, retryAt) =>
        set((state) => ({
          jobs: state.jobs.map((j) =>
            j.id === id
              ? { ...j, attempts: j.attempts + 1, lastError: error, nextAttemptAt: retryAt }
              : j,
          ),
        })),
      removeForUser: (uid) => set((state) => ({ jobs: state.jobs.filter((j) => j.uid !== uid) })),
    }),
    {
      name: OUTBOX_STORAGE_KEY,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({ jobs: state.jobs }),
    },
  ),
);

/** False until the queue has been read from storage. */
export function useOutboxHydrated(): boolean {
  return useSyncExternalStore(
    (onChange) => useOutboxStore.persist.onFinishHydration(onChange),
    () => useOutboxStore.persist.hasHydrated(),
    () => false,
  );
}

/** The queued workouts of one user, oldest first. */
export function pendingFor(jobs: readonly PendingWorkout[], uid: string | undefined) {
  return uid ? jobs.filter((j) => j.uid === uid).sort((a, b) => a.finishedAt - b.finishedAt) : [];
}

/** A queued workout as it shows in history until the server has it. */
export function pendingSession(job: PendingWorkout): Session | null {
  const content = buildSessionContent(job.session);
  if (!content) return null;
  return { ...content, id: job.id, startedAt: job.session.startedAt, endedAt: job.finishedAt };
}

/** Delay before the next background retry: 15 s, 30 s, 1 min ... capped at 15 min. */
export function retryDelayMs(attempts: number): number {
  return Math.min(15 * 60_000, 15_000 * 2 ** Math.max(0, attempts - 1));
}
