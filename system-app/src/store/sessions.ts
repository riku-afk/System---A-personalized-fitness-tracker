import { create } from 'zustand';

import type { Session } from '@/features/sessions/logic';

/** Saved workouts for the signed-in user, newest first. */
interface SessionsState {
  sessions: Session[];
  /** The first snapshot has arrived. */
  loaded: boolean;
  error: string | null;
  setSessions: (sessions: Session[]) => void;
  /** Shows a just-saved workout before the next snapshot confirms it. */
  upsert: (session: Session) => void;
  setError: (error: string | null) => void;
  reset: () => void;
}

export const useSessionsStore = create<SessionsState>((set) => ({
  sessions: [],
  loaded: false,
  error: null,
  setSessions: (sessions) => set({ sessions, loaded: true, error: null }),
  upsert: (session) =>
    set((state) => ({
      sessions: [session, ...state.sessions.filter((s) => s.id !== session.id)].sort(
        (a, b) => b.startedAt - a.startedAt,
      ),
    })),
  setError: (error) => set({ error }),
  reset: () => set({ sessions: [], loaded: false, error: null }),
}));
