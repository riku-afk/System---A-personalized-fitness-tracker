import type { PlanDay, PlanExercise } from '@/lib/schemas';

import {
  dayHighlights,
  dayMuscleRoles,
  emptyWeekPlan,
  hasAnyTraining,
  heatLevel,
  untrainedMuscles,
  weekHighlights,
  weeklyMuscleCounts,
} from './anatomy';
import type { MuscleId } from '@/lib/muscles';
import { MUSCLE_IDS } from '@/lib/muscles';

const exercise = (primary: MuscleId[], secondary: MuscleId[] = []): PlanExercise => ({
  id: primary.join('-'),
  name: 'x',
  sets: 3,
  reps: 10,
  primaryMuscles: primary,
  secondaryMuscles: secondary,
  order: 0,
});
const day = (...exercises: PlanExercise[]): PlanDay => ({ title: 'T', restDay: false, exercises });
const rest: PlanDay = { title: 'Rest', restDay: true, exercises: [] };

const bySlug = (parts: { slug?: string; intensity?: number }[]) =>
  Object.fromEntries(parts.map((p) => [p.slug, p.intensity]));

describe('dayMuscleRoles', () => {
  it('is empty for no plan and for rest days', () => {
    expect(dayMuscleRoles(null)).toEqual({});
    expect(dayMuscleRoles(rest)).toEqual({});
  });

  it('lets primary win over secondary across exercises', () => {
    const roles = dayMuscleRoles(
      day(exercise(['chest'], ['triceps']), exercise(['triceps'], ['front-delts'])),
    );
    expect(roles).toEqual({ chest: 'primary', triceps: 'primary', 'front-delts': 'secondary' });
  });
});

describe('dayHighlights', () => {
  const push = day(exercise(['chest'], ['triceps', 'front-delts']));

  it('uses intensity 1 for primary and 2 for secondary', () => {
    expect(bySlug(dayHighlights(push, 'front'))).toEqual({
      chest: 1,
      triceps: 2,
      deltoids: 2,
    });
  });

  it('only includes regions visible on the requested side', () => {
    expect(bySlug(dayHighlights(push, 'back'))).toEqual({ triceps: 2 });
  });

  it('is empty when nothing is planned or on a rest day', () => {
    expect(dayHighlights(null, 'front')).toEqual([]);
    expect(dayHighlights(rest, 'back')).toEqual([]);
  });

  it('keeps the stronger role when muscles share a region', () => {
    // front-delts (primary) and side-delts (secondary) both light up `deltoids`.
    const data = dayHighlights(day(exercise(['front-delts'], ['side-delts'])), 'front');
    expect(bySlug(data)).toEqual({ deltoids: 1 });
  });

  it('lights lats on the back only', () => {
    const pull = day(exercise(['lats']));
    expect(bySlug(dayHighlights(pull, 'back'))).toEqual({ 'upper-back': 1 });
    expect(dayHighlights(pull, 'front')).toEqual([]);
  });
});

describe('weekly view', () => {
  const plan = {
    ...emptyWeekPlan(),
    mon: day(exercise(['chest'], ['triceps'])),
    wed: day(exercise(['lats'], ['biceps'])),
    fri: day(exercise(['chest', 'triceps'])),
    sun: rest,
  };

  it('counts each muscle once per day it is targeted', () => {
    const counts = weeklyMuscleCounts(plan);
    expect(counts.chest).toBe(2);
    expect(counts.triceps).toBe(2);
    expect(counts.lats).toBe(1);
    expect(counts.biceps).toBe(1);
    expect(counts.quads).toBe(0);
  });

  it('counts a muscle once even if several exercises in a day hit it', () => {
    const doubled = { ...emptyWeekPlan(), mon: day(exercise(['chest']), exercise(['chest'])) };
    expect(weeklyMuscleCounts(doubled).chest).toBe(1);
  });

  it('shades regions by frequency and omits untrained ones', () => {
    const counts = weeklyMuscleCounts(plan);
    expect(bySlug(weekHighlights(counts, 'front'))).toEqual({
      chest: 2,
      biceps: 1,
      triceps: 2,
    });
    expect(bySlug(weekHighlights(counts, 'back'))).toEqual({ 'upper-back': 1, triceps: 2 });
  });

  it('caps the heat level at 4', () => {
    expect(heatLevel(0)).toBe(0);
    expect(heatLevel(3)).toBe(3);
    expect(heatLevel(7)).toBe(4);
  });

  it('lists muscles no day trains', () => {
    const untrained = untrainedMuscles(weeklyMuscleCounts(plan));
    expect(untrained).toContain('quads');
    expect(untrained).not.toContain('chest');
    expect(untrained.length).toBe(MUSCLE_IDS.length - 4);
  });

  it('reports whether anything is planned', () => {
    expect(hasAnyTraining(emptyWeekPlan())).toBe(false);
    expect(hasAnyTraining({ ...emptyWeekPlan(), sun: rest })).toBe(false);
    expect(hasAnyTraining(plan)).toBe(true);
  });
});
