import {
  DEFAULT_REST_SECONDS,
  firstOpenExercise,
  formatSet,
  skipRest,
  toggleSetDone,
  type ActiveSession,
  type LiveExercise,
} from '@/features/sessions/logic';

/** What the buttons on the notifications can do. */
export type LiveAction = 'complete-set' | 'skip-rest';

/** The set the workout is waiting on: the first unticked set of the first unfinished exercise. */
export interface LiveTarget {
  exercise: LiveExercise;
  setIndex: number;
}

export function currentTarget(session: ActiveSession): LiveTarget | null {
  const at = firstOpenExercise(session.exercises);
  const exercise = session.exercises[at];
  if (!exercise) return null;
  const setIndex = exercise.sets.findIndex((s) => !s.done);
  return setIndex >= 0 ? { exercise, setIndex } : null;
}

/**
 * Ticks the next set, exactly as tapping it in the app does (same function, so the rest timer
 * starts and the exercise folds when its last set is done). Nothing left to tick: unchanged.
 */
export function completeNextSet(
  session: ActiveSession,
  now: number,
  restSeconds: number = DEFAULT_REST_SECONDS,
): ActiveSession {
  const target = currentTarget(session);
  if (!target) return session;
  return toggleSetDone(session, target.exercise.key, target.setIndex, now, restSeconds);
}

export function applyLiveAction(
  session: ActiveSession,
  action: LiveAction,
  now: number,
  restSeconds: number = DEFAULT_REST_SECONDS,
): ActiveSession {
  return action === 'complete-set' ? completeNextSet(session, now, restSeconds) : skipRest(session);
}

/** The ongoing "workout in progress" notification. */
export interface WorkoutView {
  title: string;
  body: string;
  /** The notification's clock counts up from here (the system draws it, so no JS ticks). */
  startedAt: number;
  /** False once every set is ticked: there is nothing to complete, only the app to finish in. */
  canComplete: boolean;
}

export function workoutView(session: ActiveSession): WorkoutView {
  const target = currentTarget(session);
  if (!target) {
    return {
      title: 'All sets done',
      body: 'Open System to finish your workout',
      startedAt: session.startedAt,
      canComplete: false,
    };
  }
  const { exercise, setIndex } = target;
  return {
    title: exercise.name,
    body: `Set ${setIndex + 1} of ${exercise.sets.length} · ${formatSet(exercise.sets[setIndex])}`,
    startedAt: session.startedAt,
    canComplete: true,
  };
}

/** The countdown notification shown while resting. */
export interface RestView {
  title: string;
  body: string;
  /** When the rest ends, in epoch milliseconds. */
  endsAt: number;
}

/** Null when there is no rest running (or it is already over). */
export function restView(session: ActiveSession, now: number): RestView | null {
  if (session.restEndsAt === null || session.restEndsAt <= now) return null;
  const target = currentTarget(session);
  return {
    title: 'Rest',
    body: target ? `Next: set ${target.setIndex + 1} · ${target.exercise.name}` : 'All sets done',
    endsAt: session.restEndsAt,
  };
}
