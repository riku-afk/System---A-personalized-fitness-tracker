import {
  addExercise,
  createFreeformSession,
  createSession,
  setSkipped,
  toggleSetDone,
  type ActiveSession,
} from '@/features/sessions/logic';
import type { PlanDay } from '@/lib/schemas';

import { computeXp, hitAllPlanned, maxXpForSets, streakBonusPercent, xpSets } from './xp';

const exercise = (id: string, sets: number) => ({
  id,
  name: id,
  sets,
  reps: 8,
  primaryMuscles: ['chest' as const],
  secondaryMuscles: [],
  order: 0,
});
const day: PlanDay = {
  title: 'Push',
  restDay: false,
  exercises: [exercise('bench', 2), exercise('dips', 1)],
};

const tick = (s: ActiveSession, exerciseIndex: number, sets: number): ActiveSession => {
  let next = s;
  for (let i = 0; i < sets; i++) next = toggleSetDone(next, s.exercises[exerciseIndex].key, i, 1);
  return next;
};

describe('streakBonusPercent', () => {
  it.each([
    [0, 0],
    [1, 10],
    [3, 30],
    [5, 50],
    [9, 50],
    [-2, 0],
    [2.9, 20],
  ])('%s prior days gives %s%%', (days, percent) => {
    expect(streakBonusPercent(days)).toBe(percent);
  });
});

describe('hitAllPlanned', () => {
  it('is true when every planned exercise has all its sets done', () => {
    const s = tick(tick(createSession('u', 'mon', day, 1), 0, 2), 1, 1);
    expect(hitAllPlanned(s)).toBe(true);
  });

  it('is false when a planned set is missing or an exercise is skipped', () => {
    const base = createSession('u', 'mon', day, 1);
    expect(hitAllPlanned(tick(tick(base, 0, 1), 1, 1))).toBe(false);
    expect(hitAllPlanned(setSkipped(tick(base, 0, 2), base.exercises[1].key, true))).toBe(false);
  });

  it('is false for freeform workouts and ignores exercises added on the fly', () => {
    const free = addExercise(createFreeformSession('u', 1), exercise('curl', 1));
    expect(hitAllPlanned(tick(free, 0, 1))).toBe(false);

    const planned = tick(tick(createSession('u', 'mon', day, 1), 0, 2), 1, 1);
    const extended = addExercise(planned, exercise('curl', 3));
    expect(hitAllPlanned(extended)).toBe(true);
  });
});

describe('xpSets', () => {
  it('counts every set of a normal workout', () => {
    expect(xpSets(20, 2700)).toBe(20);
  });

  it('stops at 40 sets', () => {
    expect(xpSets(100, 10 * 3600)).toBe(40);
  });

  it('allows one set per 10 seconds plus two minutes of slack', () => {
    expect(xpSets(30, 60)).toBe(18);
    expect(xpSets(30, 0)).toBe(12);
    expect(xpSets(30, 69)).toBe(18);
    expect(xpSets(30, 70)).toBe(19);
  });

  it('copes with negative time and zero sets', () => {
    expect(xpSets(5, -500)).toBe(5);
    expect(xpSets(0, 100)).toBe(0);
  });
});

describe('computeXp', () => {
  it('awards 10 per set plus the finish bonus', () => {
    const s = tick(createFreeformSession('u', 1), 0, 0);
    const withSets = tick(addExercise(s, exercise('curl', 3)), 0, 3);
    const xp = computeXp(withSets, 0);
    expect(xp).toMatchObject({ sets: 3, setsXp: 30, sessionBonus: 50, planBonus: 0, total: 80 });
    expect(xp.streakBonus).toBe(0);
  });

  it('adds the plan bonus when everything planned was done', () => {
    const s = tick(tick(createSession('u', 'mon', day, 1), 0, 2), 1, 1);
    expect(computeXp(s, 0)).toMatchObject({ subtotal: 105, planBonus: 25, total: 105 });
  });

  it('applies the streak bonus to the subtotal and rounds down', () => {
    const s = tick(tick(createSession('u', 'mon', day, 1), 0, 2), 1, 1);
    expect(computeXp(s, 2)).toMatchObject({
      streakPercent: 20,
      streakDays: 2,
      total: 126,
      streakBonus: 21,
    });
    // 3 sets x 10 + 50 = 80 without the plan bonus; +10% = 88.
    expect(computeXp(tick(createSession('u', 'mon', day, 1), 0, 2), 1).total).toBe(
      Math.floor((70 * 110) / 100),
    );
  });

  it('caps the streak bonus at 50%', () => {
    const s = tick(tick(createSession('u', 'mon', day, 1), 0, 2), 1, 1);
    expect(computeXp(s, 30)).toMatchObject({ streakPercent: 50, total: 157 });
  });

  it('awards nothing for an empty workout', () => {
    expect(computeXp(createSession('u', 'mon', day, 1), 4).total).toBe(0);
  });

  it('never exceeds the ceiling the Firestore rules enforce', () => {
    for (const sets of [1, 2, 3, 10, 40]) {
      const free = addExercise(createFreeformSession('u', 1), exercise('x', sets));
      expect(computeXp(tick(free, 0, sets), 99).total).toBeLessThanOrEqual(maxXpForSets(sets));
    }
    expect(maxXpForSets(1)).toBe(127);
    expect(maxXpForSets(10)).toBe(262);
  });
});
