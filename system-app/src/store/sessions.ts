import { create } from 'zustand';

import type { Session } from '@/features/sessions/logic';

/** Saved workouts for the signed-in user, newest first. */
interface SessionsState {
  /** Saved workouts, plus the ones still waiting to sync (see `pending`). */
  sessions: Session[];
  /**
   * Finished workouts that are on this device but not in Firestore yet, by id.
   * They stay in `sessions` across snapshots until the server has them.
   */
  pending: Record<string, Session>;
  /** The first snapshot has arrived. */
  loaded: boolean;
  error: string | null;
  setSessions: (sessions: Session[]) => void;
  /** Shows a just-saved workout before the next snapshot confirms it. */
  upsert: (session: Session) => void;
  /** Shows a workout that is waiting to sync. */
  addPending: (session: Session) => void;
  /** Removes a waiting workout from history (it was deleted before it synced). */
  dropPending: (id: string) => void;
  setError: (error: string | null) => void;
  reset: () => void;
}

const byNewest = (a: Session, b: Session) => b.startedAt - a.startedAt;

export const useSessionsStore = create<SessionsState>((set) => ({
  sessions: [],
  pending: {},
  loaded: false,
  error: null,
  setSessions: (incoming) =>
    set((state) => {
      const known = new Set(incoming.map((s) => s.id));
      // Once the server has a workout it is no longer pending.
      const pending = Object.fromEntries(
        Object.entries(state.pending).filter(([id]) => !known.has(id)),
      );
      const waiting = Object.values(pending);
      return {
        sessions: waiting.length ? [...incoming, ...waiting].sort(byNewest) : incoming,
        pending,
        loaded: true,
        error: null,
      };
    }),
  upsert: (session) =>
    set((state) => {
      const { [session.id]: _synced, ...pending } = state.pending;
      return {
        sessions: [session, ...state.sessions.filter((s) => s.id !== session.id)].sort(byNewest),
        pending,
      };
    }),
  addPending: (session) =>
    set((state) => ({
      sessions: [session, ...state.sessions.filter((s) => s.id !== session.id)].sort(byNewest),
      pending: { ...state.pending, [session.id]: session },
    })),
  dropPending: (id) =>
    set((state) => {
      const { [id]: _dropped, ...pending } = state.pending;
      return { sessions: state.sessions.filter((s) => s.id !== id), pending };
    }),
  setError: (error) => set({ error }),
  reset: () => set({ sessions: [], pending: {}, loaded: false, error: null }),
}));
