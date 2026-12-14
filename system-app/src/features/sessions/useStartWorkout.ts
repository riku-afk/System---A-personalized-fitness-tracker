import { useRouter } from 'expo-router';

import { createSession, type ActiveSession } from '@/features/sessions/logic';
import type { DayKey } from '@/lib/dates';
import { useAuthStore } from '@/store/auth';
import { usePlanStore } from '@/store/plan';
import { selectActiveSession, useSessionStore } from '@/store/session';

export interface StartWorkout {
  /** The workout already in progress, if any. Only one runs at a time. */
  active: ActiveSession | null;
  /** Starts from `day`'s plan (or an empty workout when `planned` is false) and opens it. */
  start: (day: DayKey, planned: boolean) => void;
  resume: () => void;
}

/** Shared by the Workouts tab and Home, so both start a workout the same way. */
export function useStartWorkout(): StartWorkout {
  const router = useRouter();
  const uid = useAuthStore((s) => s.user?.uid);
  const active = useSessionStore(selectActiveSession(uid));
  const begin = useSessionStore((s) => s.start);

  return {
    active,
    start: (day, planned) => {
      if (!uid) return;
      const plan = usePlanStore.getState().plan;
      begin(createSession(uid, day, planned ? plan[day] : null, Date.now()));
      router.push('/workouts/session');
    },
    resume: () => router.push('/workouts/session'),
  };
}
