import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
} from 'firebase/firestore';

import { buildSessionContent, type ActiveSession, type Session } from '@/features/sessions/logic';
import { db } from '@/lib/firebase';
import { sessionContentSchema } from '@/lib/schemas';

/** `users/{uid}/sessions/{id}`. Saved workouts are immutable: created once, deleted at most. */

/** How many recent sessions the history subscription streams. */
export const HISTORY_LIMIT = 60;
/** How long a save may take before we tell the user it is not going through. */
const SAVE_TIMEOUT_MS = 10_000;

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
 * Saves a finished workout and returns it as it will appear in history.
 * Uses the workout's own ID, so retrying a failed save never duplicates it.
 */
export async function saveSession(uid: string, active: ActiveSession): Promise<Session> {
  const content = buildSessionContent(active);
  if (!content) throw new SessionSaveError('nothing-logged');

  const write = setDoc(sessionDocRef(uid, active.id), {
    ...content,
    startedAt: Timestamp.fromMillis(active.startedAt),
    endedAt: serverTimestamp(),
  });

  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new SessionSaveError('timeout')), SAVE_TIMEOUT_MS);
  });
  try {
    await Promise.race([write, timeout]);
  } finally {
    clearTimeout(timer);
  }

  return { ...content, id: active.id, startedAt: active.startedAt, endedAt: Date.now() };
}

export async function deleteSession(uid: string, id: string): Promise<void> {
  await deleteDoc(sessionDocRef(uid, id));
}
