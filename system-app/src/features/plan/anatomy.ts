import type { ExtendedBodyPart, Slug } from 'react-native-body-highlighter';

import type { DayKey } from '@/lib/dates';
import { DAY_KEYS } from '@/lib/dates';
import { MUSCLE_IDS, muscleSlug, type MuscleId } from '@/lib/muscles';
import type { PlanDay } from '@/lib/schemas';

/**
 * Pure helpers that turn a plan into what the anatomy map draws. The map's
 * `intensity` indexes into its `colors` array, starting at 1.
 */

export type BodySide = 'front' | 'back';

/** `null` = nothing planned for the day yet. */
export type WeekPlan = Record<DayKey, PlanDay | null>;

export function emptyWeekPlan(): WeekPlan {
  return { mon: null, tue: null, wed: null, thu: null, fri: null, sat: null, sun: null };
}

export type MuscleRole = 'primary' | 'secondary';

/** Role of every muscle a day targets. Primary beats secondary when both occur. */
export function dayMuscleRoles(day: PlanDay | null): Partial<Record<MuscleId, MuscleRole>> {
  const roles: Partial<Record<MuscleId, MuscleRole>> = {};
  if (!day || day.restDay) return roles;
  for (const exercise of day.exercises) {
    for (const id of exercise.secondaryMuscles) {
      roles[id] ??= 'secondary';
    }
    for (const id of exercise.primaryMuscles) {
      roles[id] = 'primary';
    }
  }
  return roles;
}

/** Day view: intensity 1 = primary (first color), 2 = secondary (second color). */
export function dayHighlights(day: PlanDay | null, side: BodySide): ExtendedBodyPart[] {
  const bySlug = new Map<Slug, 1 | 2>();
  for (const [id, role] of Object.entries(dayMuscleRoles(day)) as [MuscleId, MuscleRole][]) {
    const slug = muscleSlug(id, side);
    if (!slug) continue;
    const intensity = role === 'primary' ? 1 : 2;
    const current = bySlug.get(slug);
    if (current === undefined || intensity < current) bySlug.set(slug, intensity);
  }
  return [...bySlug].map(([slug, intensity]) => ({ slug, intensity }));
}

/** How many planned days train each muscle (primary or secondary, once per day). */
export function weeklyMuscleCounts(plan: WeekPlan): Record<MuscleId, number> {
  const counts = Object.fromEntries(MUSCLE_IDS.map((id) => [id, 0])) as Record<MuscleId, number>;
  for (const key of DAY_KEYS) {
    for (const id of Object.keys(dayMuscleRoles(plan[key]))) {
      counts[id as MuscleId] += 1;
    }
  }
  return counts;
}

/** Number of shades in the weekly heat ramp (1, 2, 3, 4+ sessions). */
export const HEAT_LEVELS = 4;

export function heatLevel(count: number): number {
  return Math.min(count, HEAT_LEVELS);
}

/**
 * Week view: intensity = heat level, 1 to 4. When several muscles share a body
 * region (e.g. the three delt heads) the region shows its most-trained muscle.
 */
export function weekHighlights(
  counts: Record<MuscleId, number>,
  side: BodySide,
): ExtendedBodyPart[] {
  const bySlug = new Map<Slug, number>();
  for (const id of MUSCLE_IDS) {
    const slug = muscleSlug(id, side);
    const level = heatLevel(counts[id]);
    if (!slug || level === 0) continue;
    bySlug.set(slug, Math.max(bySlug.get(slug) ?? 0, level));
  }
  return [...bySlug].map(([slug, intensity]) => ({ slug, intensity }));
}

/** Muscles no planned day trains. Shown as a call-out in the weekly view. */
export function untrainedMuscles(counts: Record<MuscleId, number>): MuscleId[] {
  return MUSCLE_IDS.filter((id) => counts[id] === 0);
}

/** True when at least one day has a non-rest plan with exercises. */
export function hasAnyTraining(plan: WeekPlan): boolean {
  return DAY_KEYS.some((key) => {
    const day = plan[key];
    return day !== null && !day.restDay && day.exercises.length > 0;
  });
}
