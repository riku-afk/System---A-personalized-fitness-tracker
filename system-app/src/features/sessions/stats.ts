import { addDays, eachDayOfInterval, format, isSameDay, startOfDay, startOfWeek } from 'date-fns';

import type { WeekPlan } from '@/features/plan/anatomy';
import type { Session } from '@/features/sessions/logic';
import { DAY_KEYS, dayKeyFromDate } from '@/lib/dates';
import { MUSCLES, MUSCLE_GROUPS, MUSCLE_IDS, type MuscleGroup, type MuscleId } from '@/lib/muscles';

/**
 * Numbers for the Home dashboard, derived from saved sessions and the weekly
 * plan. The week runs Monday to Sunday in the device's time zone, like the plan.
 */

export interface WeekRange {
  /** Monday 00:00. */
  start: Date;
  /** The next Monday 00:00 (exclusive). */
  end: Date;
}

export function weekRange(now: Date): WeekRange {
  const start = startOfWeek(now, { weekStartsOn: 1 });
  return { start, end: addDays(start, 7) };
}

export function sessionsInWeek(sessions: readonly Session[], now: Date): Session[] {
  const { start, end } = weekRange(now);
  return sessions.filter((s) => s.startedAt >= start.getTime() && s.startedAt < end.getTime());
}

/** Days the plan trains: not a rest day and at least one exercise. */
export function plannedWorkoutDays(plan: WeekPlan): number {
  return DAY_KEYS.filter((key) => {
    const day = plan[key];
    return day !== null && !day.restDay && day.exercises.length > 0;
  }).length;
}

/** Where an exercise works the body. Core is kept apart so it counts toward neither half. */
export type BodyRegion = 'upper' | 'lower' | 'core';

/**
 * The region of an exercise, from its first primary muscle: chest, shoulders,
 * arms and back are upper body, legs are lower body.
 */
export function bodyRegion(primaryMuscles: readonly MuscleId[]): BodyRegion | null {
  const first = primaryMuscles[0];
  if (!first) return null;
  const group = MUSCLES[first].group;
  if (group === 'legs') return 'lower';
  if (group === 'core') return 'core';
  return 'upper';
}

export interface WeekStats {
  /** Sessions finished this week. */
  workouts: number;
  /** Training days in the plan. */
  planned: number;
  /** Kilograms lifted (reps x weight over done sets). */
  volume: number;
  sets: number;
  /** Time spent training, in seconds. */
  seconds: number;
  /** Finished sets this week by body region. Starts again from zero every Monday. */
  setsByRegion: Record<BodyRegion, number>;
}

export function weekStats(sessions: readonly Session[], plan: WeekPlan, now: Date): WeekStats {
  const setsByRegion: Record<BodyRegion, number> = { upper: 0, lower: 0, core: 0 };
  let volume = 0;
  let sets = 0;
  let seconds = 0;

  const thisWeek = sessionsInWeek(sessions, now);
  for (const session of thisWeek) {
    volume += session.totalVolume;
    sets += session.totalSets;
    seconds += Math.max(0, (session.endedAt - session.startedAt) / 1000);
    for (const exercise of session.exercises) {
      const region = bodyRegion(exercise.primaryMuscles);
      if (region) setsByRegion[region] += exercise.sets.filter((set) => set.done).length;
    }
  }

  return {
    workouts: thisWeek.length,
    planned: plannedWorkoutDays(plan),
    volume,
    sets,
    seconds,
    setsByRegion,
  };
}

/** Finished sets in each of the last `weeks` weeks, oldest first; the last entry is this week. */
export function weeklySets(
  sessions: readonly Session[],
  now: Date,
  weeks = 8,
): { start: Date; sets: number }[] {
  const thisMonday = weekRange(now).start;
  const out = Array.from({ length: weeks }, (_, i) => ({
    start: addDays(thisMonday, -7 * (weeks - 1 - i)),
    sets: 0,
  }));
  for (const session of sessions) {
    const slot = out.find(
      (w) =>
        session.startedAt >= w.start.getTime() && session.startedAt < addDays(w.start, 7).getTime(),
    );
    if (slot) slot.sets += session.totalSets;
  }
  return out;
}

/** Finished sets this week for each muscle group, by the group of an exercise's first primary muscle. */
export function setsByGroup(sessions: readonly Session[], now: Date): Record<MuscleGroup, number> {
  const counts = Object.fromEntries(MUSCLE_GROUPS.map((g) => [g.id, 0])) as Record<
    MuscleGroup,
    number
  >;
  for (const session of sessionsInWeek(sessions, now)) {
    for (const exercise of session.exercises) {
      const first = exercise.primaryMuscles[0];
      if (!first) continue;
      counts[MUSCLES[first].group] += exercise.sets.filter((set) => set.done).length;
    }
  }
  return counts;
}

/**
 * How many days this week each muscle was trained (primary or secondary,
 * once per day), for the mini anatomy map.
 */
export function trainedMuscleCounts(
  sessions: readonly Session[],
  now: Date,
): Record<MuscleId, number> {
  const counts = Object.fromEntries(MUSCLE_IDS.map((id) => [id, 0])) as Record<MuscleId, number>;
  const musclesByDay = new Map<string, Set<MuscleId>>();

  for (const session of sessionsInWeek(sessions, now)) {
    const day = format(session.startedAt, 'yyyy-MM-dd');
    const muscles = musclesByDay.get(day) ?? new Set<MuscleId>();
    for (const exercise of session.exercises) {
      for (const id of [...exercise.primaryMuscles, ...exercise.secondaryMuscles]) muscles.add(id);
    }
    musclesByDay.set(day, muscles);
  }

  for (const muscles of musclesByDay.values()) {
    for (const id of muscles) counts[id] += 1;
  }
  return counts;
}

export interface StreakStats {
  current: number;
  best: number;
}

/**
 * Consecutive training days. Rest days and days the plan leaves empty do not
 * break a streak; skipping a planned training day does. Today never breaks it,
 * since the day is not over. With no training days planned at all, every day counts as
 * a training day, so the streak is simply consecutive days.
 *
 * Only the sessions the history subscription loads (the latest 60) are seen.
 */
export function streakStats(sessions: readonly Session[], plan: WeekPlan, now: Date): StreakStats {
  if (sessions.length === 0) return { current: 0, best: 0 };

  const trainedDays = new Set(sessions.map((s) => format(s.startedAt, 'yyyy-MM-dd')));
  const anyPlanned = plannedWorkoutDays(plan) > 0;
  const today = startOfDay(now);
  const first = startOfDay(Math.min(...sessions.map((s) => s.startedAt)));
  if (first > today) return { current: 0, best: 0 };

  let run = 0;
  let best = 0;
  for (const date of eachDayOfInterval({ start: first, end: today })) {
    if (trainedDays.has(format(date, 'yyyy-MM-dd'))) {
      run += 1;
      best = Math.max(best, run);
      continue;
    }
    if (isSameDay(date, today)) continue;
    const planned = plan[dayKeyFromDate(date)];
    const isTrainingDay = !anyPlanned || (planned !== null && !planned.restDay);
    if (isTrainingDay) run = 0;
  }
  return { current: run, best };
}

/** The session started today, if any (the latest one). */
export function sessionToday(sessions: readonly Session[], now: Date): Session | undefined {
  return sessions.find((s) => isSameDay(s.startedAt, now));
}

/** "Good morning" / "Good afternoon" / "Good evening" for the hour 0-23. */
export function greeting(hour: number): string {
  if (hour < 5) return 'Good evening';
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

/** 1250 -> "1.3k", 480 -> "480". Keeps chart labels short. */
export function compactNumber(value: number): string {
  if (value < 1000) return String(Math.round(value));
  const k = value / 1000;
  return `${k >= 10 ? Math.round(k) : Math.round(k * 10) / 10}k`;
}
