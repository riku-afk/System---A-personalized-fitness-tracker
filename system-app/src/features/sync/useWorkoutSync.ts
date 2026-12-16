import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { useSessionStore } from '@/store/session';
import { useSessionsStore } from '@/store/sessions';
import { useAuthStore } from '@/store/auth';
import { isGuestUid } from '@/features/guest/guestUser';
import { useOffline } from '@/lib/useOnline';
import { showSuccess } from '@/lib/toast';
import {
  pendingFor,
  pendingSession,
  useOutboxHydrated,
  useOutboxStore,
} from '@/features/sync/outbox';
import { syncPendingWorkouts, type SyncSummary } from '@/features/sync/syncWorkouts';

/** How often a background pass looks for workouts whose retry time has come. */
const CHECK_EVERY_MS = 20_000;

function announce(summary: SyncSummary): void {
  const count = summary.synced.length;
  if (count === 0) return;
  const xp = summary.synced.reduce((sum, s) => sum + s.reward.breakdown.total, 0);
  const coins = summary.synced.reduce((sum, s) => sum + s.reward.coinsEarned, 0);
  const earned = [xp > 0 ? `+${xp} XP` : '', coins > 0 ? `+${coins} coins` : '']
    .filter(Boolean)
    .join(' and ');
  showSuccess(
    count === 1 ? 'Workout synced' : `${count} workouts synced`,
    earned ? `${earned} added to your profile.` : undefined,
  );
}

/**
 * Keeps finished workouts that are not in Firestore yet safe and gets them there:
 * shows them in history, and writes them as soon as there is a connection (at launch,
 * when the connection returns, when the app comes back to the foreground, and on a
 * timer with backoff). Mount once under (tabs).
 */
export function useWorkoutSync(uid: string | undefined): void {
  const hydrated = useOutboxHydrated();
  const offline = useOffline();
  const profileReady = useAuthStore((s) => s.profile !== null);
  const jobs = useOutboxStore((s) => s.jobs);
  const [tick, setTick] = useState(0);
  const waiting = pendingFor(jobs, uid).length;
  // The guest account saves on this phone, so being offline never holds a workout back.
  const ready = Boolean(uid) && hydrated && profileReady && (!offline || isGuestUid(uid));

  // Queued workouts show in history straight away.
  useEffect(() => {
    if (!uid || !hydrated) return;
    for (const job of pendingFor(jobs, uid)) {
      const session = pendingSession(job);
      if (session) useSessionsStore.getState().addPending(session);
    }
  }, [uid, hydrated, jobs]);

  // A workout that is both "in progress" and queued was finished just before the app closed.
  useEffect(() => {
    if (!uid || !hydrated) return;
    const active = useSessionStore.getState().session;
    if (active && jobs.some((j) => j.id === active.id && j.uid === active.uid)) {
      useSessionStore.getState().clear();
    }
  }, [uid, hydrated, jobs]);

  // Launch, back online, profile loaded: try everything now.
  useEffect(() => {
    if (!ready || !uid) return;
    void syncPendingWorkouts(uid, { force: true }).then(announce);
  }, [ready, uid]);

  // Back in the foreground.
  useEffect(() => {
    if (!ready || !uid) return;
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void syncPendingWorkouts(uid, { force: true }).then(announce);
    });
    return () => sub.remove();
  }, [ready, uid]);

  // While anything is waiting: a new job, or a failed one coming due, gets another go.
  useEffect(() => {
    if (!ready || !uid || waiting === 0) return;
    void syncPendingWorkouts(uid).then(announce);
    const timer = setTimeout(() => setTick((t) => t + 1), CHECK_EVERY_MS);
    return () => clearTimeout(timer);
  }, [ready, uid, waiting, tick]);
}
