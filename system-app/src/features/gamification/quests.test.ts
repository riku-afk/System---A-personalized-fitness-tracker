import { emptyWeekPlan } from '@/features/plan/anatomy';
import type { Session } from '@/features/sessions/logic';
import type { PlanDay } from '@/lib/schemas';

import { dailyQuest, weeklyQuests } from './quests';

// Wednesday 16 Dec 2026. The week runs Mon 14 to Sun 20.
const NOW = new Date(2026, 11, 16, 9, 30);
const at = (d: number) => new Date(2026, 11, d, 18).getTime();

const push: PlanDay = {
  title: 'Push',
  restDay: false,
  exercises: [
    {
      id: 'bench',
      name: 'Bench Press',
      sets: 3,
      reps: 8,
      primaryMuscles: ['chest'],
      secondaryMuscles: [],
      order: 0,
    },
  ],
};

const session = (day: number, sets = 3, muscle: 'chest' | 'quads' = 'chest'): Session => ({
  id: `s${day}${muscle}`,
  title: 'Workout',
  dayOfWeek: 'mon',
  exercises: [
    {
      exerciseId: 'x',
      name: 'X',
      primaryMuscles: [muscle],
      secondaryMuscles: [],
      sets: Array.from({ length: sets }, () => ({ reps: 8, weight: 50, done: true })),
    },
  ],
  totalVolume: sets * 400,
  totalSets: sets,
  xpEarned: 0,
  startedAt: at(day),
  endedAt: at(day) + 3_000_000,
});

describe('dailyQuest', () => {
  it("asks for today's planned workout", () => {
    const plan = { ...emptyWeekPlan(), wed: push };
    expect(dailyQuest(plan, [], NOW)).toMatchObject({
      id: 'daily-workout',
      detail: 'Push · 1 exercise',
      progress: 0,
      done: false,
    });
    expect(dailyQuest(plan, [session(16)], NOW)).toMatchObject({ progress: 1, done: true });
  });

  it('asks for any workout when nothing is planned at all', () => {
    expect(dailyQuest(emptyWeekPlan(), [], NOW)).toMatchObject({ id: 'daily-any', done: false });
    expect(dailyQuest(emptyWeekPlan(), [session(16)], NOW)).toMatchObject({ done: true });
  });

  it('has none on a rest day or an unplanned day of a planned week', () => {
    const rest = {
      ...emptyWeekPlan(),
      mon: push,
      wed: { title: 'Rest', restDay: true, exercises: [] },
    };
    expect(dailyQuest(rest, [], NOW)).toBeNull();
    expect(dailyQuest({ ...emptyWeekPlan(), mon: push }, [], NOW)).toBeNull();
  });
});

describe('weeklyQuests', () => {
  it('tracks muscle groups, planned workouts and sets', () => {
    const plan = { ...emptyWeekPlan(), mon: push, wed: push };
    const quests = weeklyQuests(plan, [session(14), session(15, 5, 'quads')], NOW);
    expect(quests.map((q) => q.id)).toEqual(['weekly-groups', 'weekly-planned', 'weekly-sets']);

    const [groups, planned, sets] = quests;
    expect(groups).toMatchObject({ progress: 2, goal: 6, done: false });
    expect(groups.detail).toMatch(/^Still to hit: /);
    expect(planned).toMatchObject({ progress: 2, goal: 2, done: true });
    expect(sets).toMatchObject({ progress: 8, goal: 40, done: false });
  });

  it('leaves out the planned-workouts quest when nothing is planned', () => {
    expect(weeklyQuests(emptyWeekPlan(), [], NOW).map((q) => q.id)).toEqual([
      'weekly-groups',
      'weekly-sets',
    ]);
  });

  it('ignores workouts from other weeks', () => {
    const quests = weeklyQuests(emptyWeekPlan(), [session(10, 20)], NOW);
    expect(quests.find((q) => q.id === 'weekly-sets')?.progress).toBe(0);
  });

  it('caps progress at the goal', () => {
    const sets = weeklyQuests(emptyWeekPlan(), [session(14, 60)], NOW).find(
      (q) => q.id === 'weekly-sets',
    );
    expect(sets).toMatchObject({ progress: 40, done: true });
  });
});
