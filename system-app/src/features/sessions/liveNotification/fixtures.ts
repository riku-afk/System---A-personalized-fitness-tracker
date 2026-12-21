import { createSession, type ActiveSession } from '@/features/sessions/logic';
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
    {
      id: 'ohp',
      name: 'Overhead Press',
      sets: 1,
      reps: 10,
      primaryMuscles: ['front-delts'],
      secondaryMuscles: [],
      order: 1,
    },
  ],
};

/** A push day: bench (2 sets), then overhead press (1 set), started at t = 1000. */
export function pushSession(): ActiveSession {
  return createSession('u1', 'mon', day, 1000);
}
