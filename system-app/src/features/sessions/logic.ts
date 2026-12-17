import { format } from 'date-fns';

import { newId } from '@/lib/ids';
import { dayKeyFromDate, type DayKey } from '@/lib/dates';
import type { MuscleId } from '@/lib/muscles';
import {
  DAY_TITLE_MAX,
  DEFAULT_REST_SECONDS,
  MAX_SESSION_EXERCISES,
  MAX_SETS,
  sessionContentSchema,
  type PlanDay,
  type PlanExercise,
  type SessionContent,
  type SessionExercise,
  type SessionSet,
} from '@/lib/schemas';

/**
 * Pure helpers for a workout in progress. The zustand store wraps these, so
 * everything here is testable without React, storage or Firebase.
 */

export { DEFAULT_REST_SECONDS };
export const REST_STEP_SECONDS = 15;
const MAX_REST_SECONDS = 15 * 60;
const FREEFORM_TITLE = 'Workout';

export interface LiveExercise {
  /** Unique within the session, so the same exercise can be added twice. */
  key: string;
  exerciseId: string;
  name: string;
  primaryMuscles: MuscleId[];
  secondaryMuscles: MuscleId[];
  /** What the plan asked for, shown as a hint. */
  targetSets: number;
  targetReps: number;
  targetWeight?: number;
  /** Came from the plan day this workout started from, rather than being added on the fly. */
  fromPlan?: boolean;
  skipped: boolean;
  /**
   * The user is done with this exercise and it has left the list of exercises still to do.
   * Optional because workouts saved on a device before this existed do not have it.
   */
  completed?: boolean;
  sets: SessionSet[];
}

/** A workout in progress. Every timestamp is epoch milliseconds so it survives JSON storage. */
export interface ActiveSession {
  id: string;
  uid: string;
  /** Plan day this workout came from (today's day for a freeform workout). */
  dayOfWeek: DayKey;
  title: string;
  startedAt: number;
  exercises: LiveExercise[];
  /** When the current rest countdown ends, or null when not resting. */
  restEndsAt: number | null;
}

/** A saved session, as shown in history. */
export interface Session extends SessionContent {
  id: string;
  startedAt: number;
  endedAt: number;
}

export function liveExerciseFromPlan(exercise: PlanExercise, fromPlan = false): LiveExercise {
  const weight = exercise.targetWeight ?? 0;
  return {
    key: newId(),
    exerciseId: exercise.id,
    name: exercise.name,
    primaryMuscles: [...exercise.primaryMuscles],
    secondaryMuscles: [...exercise.secondaryMuscles],
    targetSets: exercise.sets,
    targetReps: exercise.reps,
    targetWeight: exercise.targetWeight,
    fromPlan,
    skipped: false,
    sets: Array.from({ length: exercise.sets }, () => ({
      reps: exercise.reps,
      weight,
      done: false,
    })),
  };
}

/** Starts from a plan day. Pass `null` for a freeform workout with no exercises yet. */
export function createSession(
  uid: string,
  dayOfWeek: DayKey,
  day: PlanDay | null,
  now: number,
): ActiveSession {
  const planned = day && !day.restDay;
  return {
    id: newId(),
    uid,
    dayOfWeek,
    title: planned ? day.title : FREEFORM_TITLE,
    startedAt: now,
    exercises: planned ? day.exercises.map((e) => liveExerciseFromPlan(e, true)) : [],
    restEndsAt: null,
  };
}

export function createFreeformSession(uid: string, now: number): ActiveSession {
  return createSession(uid, dayKeyFromDate(new Date(now)), null, now);
}

function mapExercise(
  session: ActiveSession,
  key: string,
  update: (exercise: LiveExercise) => LiveExercise,
): ActiveSession {
  return {
    ...session,
    exercises: session.exercises.map((e) => (e.key === key ? update(e) : e)),
  };
}

export function updateSet(
  session: ActiveSession,
  key: string,
  index: number,
  patch: Partial<Pick<SessionSet, 'reps' | 'weight'>>,
): ActiveSession {
  return mapExercise(session, key, (e) => ({
    ...e,
    sets: e.sets.map((s, i) => (i === index ? { ...s, ...patch } : s)),
  }));
}

/** Ticks a set done (starting the rest timer) or un-ticks it. */
export function toggleSetDone(
  session: ActiveSession,
  key: string,
  index: number,
  now: number,
  restSeconds: number = DEFAULT_REST_SECONDS,
): ActiveSession {
  const exercise = session.exercises.find((e) => e.key === key);
  const set = exercise?.sets[index];
  if (!set) return session;

  const done = !set.done;
  const next = mapExercise(session, key, (e) => ({
    ...e,
    sets: e.sets.map((s, i) => (i === index ? { ...s, done } : s)),
  }));
  return done ? { ...next, restEndsAt: now + restSeconds * 1000 } : next;
}

/** Adds a set that starts from the previous set's numbers. */
export function addSet(session: ActiveSession, key: string): ActiveSession {
  return mapExercise(session, key, (e) => {
    if (e.sets.length >= MAX_SETS) return e;
    const last = e.sets[e.sets.length - 1];
    return {
      ...e,
      sets: [
        ...e.sets,
        { reps: last?.reps ?? e.targetReps, weight: last?.weight ?? 0, done: false },
      ],
    };
  });
}

/** Removes one set. An exercise always keeps at least one (skip it instead). */
export function removeSet(session: ActiveSession, key: string, index: number): ActiveSession {
  return mapExercise(session, key, (e) =>
    e.sets.length <= 1 ? e : { ...e, sets: e.sets.filter((_, i) => i !== index) },
  );
}

/** Skipping or restoring an exercise is a new step in the workout, so any running rest ends. */
export function setSkipped(session: ActiveSession, key: string, skipped: boolean): ActiveSession {
  return { ...mapExercise(session, key, (e) => ({ ...e, skipped })), restEndsAt: null };
}

/**
 * Marks an exercise as finished (or brings it back). Its done sets still count; sets that were
 * never ticked stay uncounted. A skipped exercise cannot be completed.
 *
 * The rest from before is dropped. Finishing an exercise that has done sets starts a fresh rest
 * (when `now` is given), so a rest left over from another exercise never keeps running.
 */
export function setCompleted(
  session: ActiveSession,
  key: string,
  completed: boolean,
  now?: number,
  restSeconds: number = DEFAULT_REST_SECONDS,
): ActiveSession {
  const exercise = session.exercises.find((e) => e.key === key);
  if (!exercise || exercise.skipped) return session;
  const next = mapExercise(session, key, (e) => ({ ...e, completed }));
  const rests = completed && now !== undefined && exercise.sets.some((s) => s.done);
  return { ...next, restEndsAt: rests ? now + restSeconds * 1000 : null };
}

export function addExercise(session: ActiveSession, exercise: PlanExercise): ActiveSession {
  if (session.exercises.length >= MAX_SESSION_EXERCISES) return session;
  return { ...session, exercises: [...session.exercises, liveExerciseFromPlan(exercise)] };
}

/** Adds several exercises at once, in order, stopping at the per-workout limit. */
export function addExercises(
  session: ActiveSession,
  exercises: readonly PlanExercise[],
): ActiveSession {
  return exercises.reduce(addExercise, session);
}

// ---- Rest timer -----------------------------------------------------------

/** Whole seconds left on the rest timer; 0 when not resting or finished. */
export function restRemainingSeconds(session: ActiveSession, now: number): number {
  if (session.restEndsAt === null) return 0;
  return Math.max(0, Math.ceil((session.restEndsAt - now) / 1000));
}

/** Shortens or extends the running rest. Does nothing when not resting. */
export function adjustRest(
  session: ActiveSession,
  deltaSeconds: number,
  now: number,
): ActiveSession {
  if (session.restEndsAt === null) return session;
  const remaining = Math.max(0, session.restEndsAt - now) / 1000;
  const next = Math.min(MAX_REST_SECONDS, remaining + deltaSeconds);
  return { ...session, restEndsAt: next <= 0 ? null : now + next * 1000 };
}

export function skipRest(session: ActiveSession): ActiveSession {
  return { ...session, restEndsAt: null };
}

// ---- Summary --------------------------------------------------------------

export interface Totals {
  /** Sets ticked done, across exercises that are not skipped. */
  totalSets: number;
  /** Sum of reps x kg over done sets. */
  totalVolume: number;
  /** Exercises with at least one done set. */
  exerciseCount: number;
}

function countedExercises(session: ActiveSession): LiveExercise[] {
  return session.exercises.filter((e) => !e.skipped && e.sets.some((s) => s.done));
}

export function setVolume(set: Pick<SessionSet, 'reps' | 'weight' | 'done'>): number {
  return set.done ? set.reps * set.weight : 0;
}

export function sessionTotals(exercises: readonly { sets: readonly SessionSet[] }[]): Totals {
  let totalSets = 0;
  let totalVolume = 0;
  let exerciseCount = 0;
  for (const exercise of exercises) {
    const done = exercise.sets.filter((s) => s.done);
    if (done.length === 0) continue;
    exerciseCount += 1;
    totalSets += done.length;
    totalVolume += done.reduce((sum, s) => sum + setVolume(s), 0);
  }
  return { totalSets, totalVolume, exerciseCount };
}

/** Live totals for the in-progress screen (skipped exercises do not count). */
export function liveTotals(session: ActiveSession): Totals {
  return sessionTotals(countedExercises(session));
}

/**
 * The document to save. Skipped exercises and exercises with no done set are
 * left out. Returns null when nothing was logged or the data is invalid.
 */
export function buildSessionContent(session: ActiveSession, xpEarned = 0): SessionContent | null {
  const exercises: SessionExercise[] = countedExercises(session).map((e) => ({
    exerciseId: e.exerciseId,
    name: e.name,
    primaryMuscles: e.primaryMuscles,
    secondaryMuscles: e.secondaryMuscles,
    sets: e.sets,
  }));
  if (exercises.length === 0) return null;

  const { totalSets, totalVolume } = sessionTotals(exercises);
  const result = sessionContentSchema.safeParse({
    title: session.title.trim().slice(0, DAY_TITLE_MAX) || FREEFORM_TITLE,
    dayOfWeek: session.dayOfWeek,
    exercises,
    totalVolume,
    totalSets,
    xpEarned,
  });
  return result.success ? result.data : null;
}

// ---- Accordion and previous sets ------------------------------------------

/** Nothing left to do here: skipped, completed, or every set ticked. */
export function isExerciseDone(exercise: LiveExercise): boolean {
  return exercise.skipped || !!exercise.completed || exercise.sets.every((s) => s.done);
}

/** Index of the first exercise still to do, or -1 when everything is done. */
export function firstOpenExercise(exercises: readonly LiveExercise[]): number {
  return exercises.findIndex((e) => !isExerciseDone(e));
}

/**
 * Where to go after `key` is done: the next unfinished exercise after it, else the first
 * unfinished one anywhere. Null when every exercise is done.
 */
export function nextExerciseKey(exercises: readonly LiveExercise[], key: string): string | null {
  const at = exercises.findIndex((e) => e.key === key);
  const after = exercises.slice(at + 1).find((e) => !isExerciseDone(e));
  return (after ?? exercises.find((e) => !isExerciseDone(e)))?.key ?? null;
}

/** "Next: set 3" while the exercise has sets left, otherwise "Next exercise". */
export function nextUpLabel(exercises: readonly LiveExercise[], currentKey: string | null): string {
  const current =
    exercises.find((e) => e.key === currentKey && !e.skipped) ??
    exercises.find((e) => !isExerciseDone(e));
  if (!current) return 'All sets done';
  const set = current.sets.findIndex((s) => !s.done);
  return set >= 0 ? `Next: set ${set + 1}` : 'Next exercise';
}

/**
 * The sets done the last time this exercise was saved, newest workout first. Null when it has
 * never been logged. `history` is newest first, as the sessions store keeps it.
 */
export function previousSets(
  history: readonly Pick<Session, 'exercises'>[],
  exerciseId: string,
): SessionSet[] | null {
  for (const session of history) {
    const found = session.exercises.find((e) => e.exerciseId === exerciseId);
    const done = found?.sets.filter((s) => s.done) ?? [];
    if (done.length > 0) return done;
  }
  return null;
}

/** "50 × 8", or "BW × 8" for bodyweight sets. */
export function formatPreviousSet(set: Pick<SessionSet, 'reps' | 'weight'>): string {
  return `${set.weight > 0 ? set.weight : 'BW'} × ${set.reps}`;
}

// ---- Formatting -----------------------------------------------------------

/** "4:05" under an hour, "1:02:03" from an hour up. */
export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(s / 3600);
  const minutes = Math.floor((s % 3600) / 60);
  const seconds = s % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(seconds)}` : `${minutes}:${pad(seconds)}`;
}

/** "45 min", "1 h 05 min". Used on summaries, where seconds are noise. */
export function formatDuration(totalSeconds: number): string {
  const minutes = Math.max(0, Math.round(totalSeconds / 60));
  if (minutes < 60) return `${minutes} min`;
  return `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')} min`;
}

/** "1,250 kg". */
export function formatVolume(kg: number): string {
  return `${Math.round(kg).toLocaleString('en-US')} kg`;
}

/** "60 kg × 8", or "8 reps" for bodyweight sets. */
export function formatSet(set: Pick<SessionSet, 'reps' | 'weight'>): string {
  return set.weight > 0 ? `${set.weight} kg × ${set.reps}` : `${set.reps} reps`;
}

/** "Mon 14 Dec · 6:30 PM", in the device's time zone. */
export function formatSessionDate(epochMs: number): string {
  return format(epochMs, 'EEE d MMM · h:mm a');
}
