import { createSession, toggleSetDone, type ActiveSession } from '@/features/sessions/logic';
import type { PlanDay } from '@/lib/schemas';

const day: PlanDay = {
  title: 'Push',
  restDay: false,
  exercises: [
    {
      id: 'bench',
      name: 'Bench Press',
      sets: 2,
      reps: 8,
      primaryMuscles: ['chest'],
      secondaryMuscles: [],
      order: 0,
    },
  ],
};

/** A workout with one set ticked, as it would be when the user taps Finish. */
export function finishedWorkout(uid = 'u1', startedAt = 1_000): ActiveSession {
  const s = createSession(uid, 'mon', day, startedAt);
  return toggleSetDone(s, s.exercises[0].key, 0, startedAt + 1);
}
