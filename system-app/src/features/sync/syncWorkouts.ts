import { buildReward, type Reward } from '@/features/gamification/award';
import { saveSession } from '@/features/sessions/api';
import { buildSessionContent, type Session } from '@/features/sessions/logic';
import {
  pendingFor,
  retryDelayMs,
  useOutboxStore,
  type PendingWorkout,
} from '@/features/sync/outbox';
import { useAuthStore } from '@/store/auth';
import { usePlanStore } from '@/store/plan';
import { useSessionsStore } from '@/store/sessions';

export interface SyncedWorkout {
  job: PendingWorkout;
  session: Session;
  reward: Reward;
}

export interface SyncSummary {
  synced: SyncedWorkout[];
  /** Workouts that are still waiting after this pass. */
  remaining: number;
}

export interface SyncOptions {
  /** Try every queued workout now, even ones a recent failure put on hold. */
  force?: boolean;
}

/** Failures that mean "no connection": the rest of the queue would fail the same way. */
function isConnectivityError(error: unknown): boolean {
  const code = (error as { code?: unknown } | null)?.code;
  return (
    code === 'timeout' ||
    code === 'unavailable' ||
    code === 'deadline-exceeded' ||
    code === 'cancelled' ||
    code === 'auth/network-request-failed'
  );
}

function errorCode(error: unknown): string {
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === 'string' ? code : 'unknown';
}

async function syncPass(uid: string, { force = false }: SyncOptions): Promise<SyncSummary> {
  const synced: SyncedWorkout[] = [];
  const due = pendingFor(useOutboxStore.getState().jobs, uid).filter(
    (job) => force || job.nextAttemptAt <= Date.now(),
  );

  // Oldest first: each workout's XP and streak build on the one before it.
  for (const queued of due) {
    // Someone else may have signed in, or the job was deleted, while an earlier one was saving.
    if (useAuthStore.getState().user?.uid !== uid) break;
    const job = useOutboxStore.getState().jobs.find((j) => j.id === queued.id);
    if (!job) continue;

    const fail = (error: unknown) => {
      const code = errorCode(error);
      useOutboxStore
        .getState()
        .recordFailure(job.id, code, Date.now() + retryDelayMs(job.attempts + 1));
      return code;
    };

    const profile = useAuthStore.getState().profile;
    // Without the profile there is no XP to work out yet: leave it queued for the next pass.
    if (!profile) continue;
    const content = buildSessionContent(job.session);
    if (!content) {
      // Unreadable, but still the user's data: keep it, never drop it.
      fail({ code: 'invalid-workout' });
      continue;
    }

    try {
      // Worked out fresh from the profile as it is now, so queued workouts never use stale XP.
      const reward = buildReward({
        active: job.session,
        content,
        profile: {
          xp: profile.xp,
          streak: profile.streak,
          totals: profile.totals,
          achievements: profile.achievements,
          coins: profile.coins,
          lastRewardDay: profile.lastRewardDay,
        },
        plan: usePlanStore.getState().plan,
        sessions: useSessionsStore.getState().sessions.filter((s) => s.startedAt <= job.finishedAt),
        now: job.finishedAt,
      });
      const session = await saveSession(uid, job.session, reward, job.finishedAt);

      // The server has it: only now may it leave the device.
      useOutboxStore.getState().remove(job.id);
      useSessionsStore.getState().upsert(session);
      // The profile snapshot will confirm these values; applying them now keeps the next
      // queued workout building on this one.
      const current = useAuthStore.getState().profile;
      if (current && reward.patch) {
        useAuthStore.getState().setProfile({ ...current, ...reward.patch });
      }
      synced.push({ job, session, reward });
    } catch (error) {
      fail(error);
      if (isConnectivityError(error)) break;
    }
  }

  return { synced, remaining: pendingFor(useOutboxStore.getState().jobs, uid).length };
}

let queue: Promise<unknown> = Promise.resolve();

/**
 * Writes the user's queued workouts to Firestore, one pass at a time. A failure leaves
 * the workout queued and schedules a retry; nothing is ever dropped on failure.
 */
export function syncPendingWorkouts(uid: string, options: SyncOptions = {}): Promise<SyncSummary> {
  const pass = queue.then(() => syncPass(uid, options));
  queue = pass.catch(() => undefined);
  return pass;
}
