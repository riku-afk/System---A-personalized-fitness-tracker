import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  writeBatch,
} from 'firebase/firestore';

import type { Reward } from '@/features/gamification/award';
import { isGuestUid } from '@/features/guest/guestUser';
import {
  deleteGuestSession,
  saveGuestSession,
  subscribeToGuestSessions,
} from '@/features/guest/localApi';
import { buildSessionContent, type ActiveSession, type Session } from '@/features/sessions/logic';
import { db } from '@/lib/firebase';
import { sessionContentSchema } from '@/lib/schemas';

/** `users/{uid}/sessions/{id}`. Saved workouts are immutable: created once, deleted at most. */

/** How many recent sessions the history subscription streams. */
export const HISTORY_LIMIT = 60;
/** How long a save may take before we tell the user it is not going through. */
const SAVE_TIMEOUT_MS = 10_000;
/**
 * A workout finished this recently is stamped with the server's clock. Older ones
 * (synced after being offline) keep the time the user actually finished, so the
 * duration in history stays right. The rules accept both.
 */
const SERVER_CLOCK_WINDOW_MS = 120_000;

export class SessionSaveError extends Error {
  readonly code: 'nothing-logged' | 'timeout';

  constructor(code: 'nothing-logged' | 'timeout') {
    super(code);
    this.name = 'SessionSaveError';
    this.code = code;
  }
}

const sessionsCollection = (uid: string) => collection(db, 'users', uid, 'sessions');
const sessionDocRef = (uid: string, id: string) => doc(db, 'users', uid, 'sessions', id);
const userDocRef = (uid: string) => doc(db, 'users', uid);

/** Parses a stored session. Returns null for anything that no longer matches the schema. */
export function parseSession(id: string, data: unknown): Session | null {
  if (typeof data !== 'object' || data === null) return null;
  const { startedAt, endedAt } = data as { startedAt?: unknown; endedAt?: unknown };
  if (!(startedAt instanceof Timestamp) || !(endedAt instanceof Timestamp)) return null;

  const content = sessionContentSchema.safeParse(data);
  if (!content.success) return null;
  return { ...content.data, id, startedAt: startedAt.toMillis(), endedAt: endedAt.toMillis() };
}

export function subscribeToSessions(
  uid: string,
  onSessions: (sessions: Session[]) => void,
  onError: (error: unknown) => void,
): () => void {
  if (isGuestUid(uid)) return subscribeToGuestSessions(onSessions);
  const recent = query(sessionsCollection(uid), orderBy('startedAt', 'desc'), limit(HISTORY_LIMIT));
  return onSnapshot(
    recent,
    (snapshot) => {
      const sessions: Session[] = [];
      for (const document of snapshot.docs) {
        // A just-saved session has no server time yet; use the local estimate.
        const session = parseSession(document.id, document.data({ serverTimestamps: 'estimate' }));
        if (session) sessions.push(session);
      }
      onSessions(sessions);
    },
    onError,
  );
}

/**
 * Every saved workout, newest first, not only the latest `HISTORY_LIMIT`. Read once on demand
 * (it costs a read per workout), for totals that must cover the whole history.
 */
export async function fetchAllSessions(uid: string): Promise<Session[]> {
  if (isGuestUid(uid)) {
    let all: Session[] = [];
    subscribeToGuestSessions((sessions) => (all = sessions))();
    return all;
  }
  const snapshot = await getDocs(query(sessionsCollection(uid), orderBy('startedAt', 'desc')));
  const sessions: Session[] = [];
  for (const document of snapshot.docs) {
    const session = parseSession(document.id, document.data({ serverTimestamps: 'estimate' }));
    if (session) sessions.push(session);
  }
  return sessions;
}

/**
 * Saves a finished workout and returns it as it will appear in history.
 * Uses the workout's own ID, so retrying a failed save never duplicates it.
 *
 * With a `reward`, the workout and the profile update (XP, level, streak,
 * lifetime totals, badges) are written together in one batch: the rules only
 * let XP rise alongside the workout that earned it.
 *
 * `finishedAt` is when the user finished; pass it when the save may happen later.
 */
export async function saveSession(
  uid: string,
  active: ActiveSession,
  reward?: Reward,
  finishedAt?: number,
): Promise<Session> {
  const content = buildSessionContent(active, reward?.breakdown.total ?? 0);
  if (!content) throw new SessionSaveError('nothing-logged');

  if (isGuestUid(uid)) {
    // On this phone: no network, no timeout, nothing to retry.
    const saved = saveGuestSession(
      active,
      content.xpEarned,
      reward?.patch ?? undefined,
      finishedAt,
    );
    if (!saved) throw new SessionSaveError('nothing-logged');
    return saved;
  }

  const delayed = finishedAt !== undefined && Date.now() - finishedAt > SERVER_CLOCK_WINDOW_MS;
  const endedAtMs =
    finishedAt !== undefined && delayed ? Math.max(finishedAt, active.startedAt) : Date.now();
  const sessionData = {
    ...content,
    startedAt: Timestamp.fromMillis(active.startedAt),
    endedAt: delayed ? Timestamp.fromMillis(endedAtMs) : serverTimestamp(),
  };
  let write: Promise<void>;
  if (reward?.patch) {
    const batch = writeBatch(db);
    batch.set(sessionDocRef(uid, active.id), sessionData);
    batch.update(userDocRef(uid), { ...reward.patch, lastSessionId: active.id });
    write = batch.commit();
  } else {
    // No reward, or none left for today: the workout alone is saved, and the profile stays as it is.
    write = setDoc(sessionDocRef(uid, active.id), sessionData);
  }

  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new SessionSaveError('timeout')), SAVE_TIMEOUT_MS);
  });
  try {
    await Promise.race([write, timeout]);
  } catch (error) {
    // A retry after a save that went through but was not acknowledged in time is refused
    // (saved workouts cannot be rewritten). If the workout is there, the save worked.
    if (!(await alreadySaved(uid, active.id, error))) throw error;
  } finally {
    clearTimeout(timer);
  }

  return { ...content, id: active.id, startedAt: active.startedAt, endedAt: endedAtMs };
}

async function alreadySaved(uid: string, id: string, error: unknown): Promise<boolean> {
  const code = (error as { code?: unknown } | null)?.code;
  if (code !== 'permission-denied') return false;
  try {
    return (await getDoc(sessionDocRef(uid, id))).exists();
  } catch {
    return false;
  }
}

export async function deleteSession(uid: string, id: string): Promise<void> {
  if (isGuestUid(uid)) return deleteGuestSession(id);
  await deleteDoc(sessionDocRef(uid, id));
}
