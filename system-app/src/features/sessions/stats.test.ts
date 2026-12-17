import { emptyWeekPlan, type WeekPlan } from '@/features/plan/anatomy';
import type { PlanDay } from '@/lib/schemas';

import type { Session } from './logic';
import {
  bodyRegion,
  compactNumber,
  greeting,
  plannedWorkoutDays,
  sessionToday,
  sessionsInWeek,
  streakStats,
  trainedMuscleCounts,
  weekRange,
  weekStats,
} from './stats';

// Wednesday 16 Dec 2026, local time. That week runs Mon 14 to Sun 20 Dec.
const NOW = new Date(2026, 11, 16, 12, 0);
const at = (day: number, hour = 18, minute = 0) => new Date(2026, 11, day, hour, minute).getTime();

function session(
  startedAt: number,
  over: Partial<Session> & { muscles?: [string[], string[]] } = {},
): Session {
  const [primary, secondary] = over.muscles ?? [['chest'], ['triceps']];
  return {
    id: `s${startedAt}`,
    title: 'Push',
    dayOfWeek: 'mon',
    startedAt,
    endedAt: startedAt + 45 * 60 * 1000,
    totalVolume: 1000,
    totalSets: 10,
    xpEarned: 0,
    exercises: [
      {
        exerciseId: 'e',
        name: 'Bench',
        primaryMuscles: primary as never,
        secondaryMuscles: secondary as never,
        sets: [{ reps: 10, weight: 100, done: true }],
      },
    ],
    ...over,
  };
}

const training = (title = 'Train'): PlanDay => ({
  title,
  restDay: false,
  exercises: [
    {
      id: 'x',
      name: 'Bench',
      sets: 3,
      reps: 10,
      primaryMuscles: ['chest'],
      secondaryMuscles: [],
      order: 0,
    },
  ],
});
const rest: PlanDay = { title: 'Rest', restDay: true, exercises: [] };

const planWith = (days: Partial<WeekPlan>): WeekPlan => ({ ...emptyWeekPlan(), ...days });

describe('weekRange / sessionsInWeek', () => {
  it('runs Monday 00:00 to the next Monday 00:00', () => {
    const { start, end } = weekRange(NOW);
    expect(start).toEqual(new Date(2026, 11, 14, 0, 0));
    expect(end).toEqual(new Date(2026, 11, 21, 0, 0));
  });

  it('puts a Sunday in the week that started the Monday before', () => {
    expect(weekRange(new Date(2026, 11, 20, 23, 59)).start).toEqual(new Date(2026, 11, 14));
  });

  it('keeps only sessions started inside the week', () => {
    const inside = [session(at(14, 0, 0)), session(at(16)), session(at(20, 23, 59))];
    const outside = [session(at(13, 23, 59)), session(at(21, 0, 0))];
    expect(sessionsInWeek([...outside, ...inside], NOW)).toEqual(inside);
  });
});

describe('plannedWorkoutDays', () => {
  it('counts training days, not rest days, empty days or gaps', () => {
    const plan = planWith({
      mon: training(),
      tue: rest,
      wed: training(),
      thu: { title: 'Empty', restDay: false, exercises: [] },
    });
    expect(plannedWorkoutDays(plan)).toBe(2);
    expect(plannedWorkoutDays(emptyWeekPlan())).toBe(0);
  });
});

describe('bodyRegion', () => {
  it('sorts an exercise by its first primary muscle', () => {
    expect(bodyRegion(['chest'])).toBe('upper');
    expect(bodyRegion(['front-delts', 'side-delts'])).toBe('upper');
    expect(bodyRegion(['biceps'])).toBe('upper');
    expect(bodyRegion(['lats', 'biceps'])).toBe('upper');
    expect(bodyRegion(['quads', 'glutes'])).toBe('lower');
    expect(bodyRegion(['calves'])).toBe('lower');
    expect(bodyRegion(['abs'])).toBe('core');
    expect(bodyRegion([])).toBeNull();
  });
});

describe('weekStats', () => {
  const plan = planWith({ mon: training(), wed: training(), fri: training() });

  it('is all zeros with no sessions', () => {
    expect(weekStats([], plan, NOW)).toMatchObject({
      workouts: 0,
      planned: 3,
      volume: 0,
      sets: 0,
      seconds: 0,
    });
  });

  it("totals only this week's sessions", () => {
    const sessions = [
      session(at(14), { totalVolume: 4000, totalSets: 12 }),
      session(at(16), { totalVolume: 2500, totalSets: 8 }),
      session(at(10), { totalVolume: 99999, totalSets: 99 }), // last week
    ];
    const stats = weekStats(sessions, plan, NOW);
    expect(stats).toMatchObject({ workouts: 2, planned: 3, volume: 6500, sets: 20 });
    expect(stats.seconds).toBe(2 * 45 * 60);
  });

  it('counts finished sets for the upper and lower body, and keeps core apart', () => {
    const lifts = (
      name: string,
      primary: string[],
      done: boolean[],
    ): Session['exercises'][number] => ({
      exerciseId: name,
      name,
      primaryMuscles: primary as never,
      secondaryMuscles: [],
      sets: done.map((d) => ({ reps: 8, weight: 50, done: d })),
    });
    const mixed = session(at(14), {
      exercises: [
        lifts('Bench', ['chest'], [true, true, true]),
        lifts('Row', ['lats'], [true, true]),
        lifts('Squat', ['quads'], [true, true, true, false]),
        lifts('Plank', ['abs'], [true]),
      ],
    });
    const lastWeek = session(at(10), { exercises: [lifts('Squat', ['quads'], [true, true])] });
    expect(weekStats([mixed, lastWeek], plan, NOW).setsByRegion).toEqual({
      upper: 5,
      lower: 3,
      core: 1,
    });
  });

  it('starts every week from zero', () => {
    const lastWeek = session(at(10));
    expect(weekStats([lastWeek], plan, NOW).setsByRegion).toEqual({ upper: 0, lower: 0, core: 0 });
    const nextWeek = new Date(2026, 11, 22, 9, 0);
    expect(weekStats([session(at(16))], plan, nextWeek).setsByRegion).toEqual({
      upper: 0,
      lower: 0,
      core: 0,
    });
  });

  it('ignores a session whose end is before its start', () => {
    const odd = session(at(16), { endedAt: at(16) - 1000 });
    expect(weekStats([odd], plan, NOW).seconds).toBe(0);
  });
});

describe('trainedMuscleCounts', () => {
  it('counts primary and secondary muscles once per day', () => {
    const counts = trainedMuscleCounts(
      [
        session(at(14, 9)), // Mon: chest + triceps
        session(at(14, 18)), // Mon again: must not double count
        session(at(16), { muscles: [['triceps', 'biceps'], []] }), // Wed
      ],
      NOW,
    );
    expect(counts.chest).toBe(1);
    expect(counts.triceps).toBe(2);
    expect(counts.biceps).toBe(1);
    expect(counts.quads).toBe(0);
  });

  it("ignores other weeks' sessions", () => {
    expect(trainedMuscleCounts([session(at(10))], NOW).chest).toBe(0);
  });
});

describe('streakStats', () => {
  const noPlan = emptyWeekPlan();

  it('is zero without sessions', () => {
    expect(streakStats([], noPlan, NOW)).toEqual({ current: 0, best: 0 });
  });

  it('counts consecutive days up to today', () => {
    const s = [session(at(14)), session(at(15)), session(at(16))];
    expect(streakStats(s, noPlan, NOW)).toEqual({ current: 3, best: 3 });
  });

  it("does not break the streak just because today's workout has not happened yet", () => {
    const s = [session(at(14)), session(at(15))];
    expect(streakStats(s, noPlan, NOW)).toEqual({ current: 2, best: 2 });
  });

  it('breaks on a missed day when nothing is planned (every day counts)', () => {
    const s = [session(at(14)), session(at(16))];
    expect(streakStats(s, noPlan, NOW)).toEqual({ current: 1, best: 1 });
  });

  it('breaks on a missed planned training day', () => {
    const plan = planWith({ mon: training(), tue: training(), wed: training() });
    const s = [session(at(14)), session(at(16))]; // skipped Tuesday
    expect(streakStats(s, plan, NOW)).toEqual({ current: 1, best: 1 });
  });

  it('does not break on rest days or days the plan leaves empty', () => {
    const plan = planWith({ mon: training(), tue: rest, wed: training() });
    const s = [session(at(14)), session(at(16))];
    expect(streakStats(s, plan, NOW)).toEqual({ current: 2, best: 2 });

    const gaps = planWith({ mon: training(), wed: training() }); // Tuesday not planned
    expect(streakStats(s, gaps, NOW)).toEqual({ current: 2, best: 2 });
  });

  it('keeps the best run from earlier history', () => {
    const s = [session(at(1)), session(at(2)), session(at(3)), session(at(15)), session(at(16))];
    expect(streakStats(s, noPlan, NOW)).toEqual({ current: 2, best: 3 });
  });

  it('counts several sessions on one day as one day', () => {
    const s = [session(at(15, 8)), session(at(15, 19)), session(at(16))];
    expect(streakStats(s, noPlan, NOW)).toEqual({ current: 2, best: 2 });
  });

  it('is zero when the last workout is older than yesterday and the plan expected one', () => {
    const plan = planWith({ mon: training(), tue: training(), wed: training() });
    // Trained Monday only; Tuesday (planned) was missed, so the run is over.
    expect(streakStats([session(at(14))], plan, NOW).current).toBe(0);
  });
});

describe('sessionToday', () => {
  it('finds a session started today', () => {
    const today = session(at(16, 7));
    expect(sessionToday([session(at(15)), today], NOW)).toBe(today);
    expect(sessionToday([session(at(15))], NOW)).toBeUndefined();
  });
});

describe('greeting', () => {
  it.each([
    [3, 'Good evening'],
    [5, 'Good morning'],
    [11, 'Good morning'],
    [12, 'Good afternoon'],
    [17, 'Good afternoon'],
    [18, 'Good evening'],
    [23, 'Good evening'],
  ])('at %i:00 says %s', (hour, text) => {
    expect(greeting(hour)).toBe(text);
  });
});

describe('compactNumber', () => {
  it.each([
    [0, '0'],
    [480, '480'],
    [999, '999'],
    [1000, '1k'],
    [1250, '1.3k'],
    [4820, '4.8k'],
    [12400, '12k'],
  ])('%d -> %s', (n, text) => {
    expect(compactNumber(n)).toBe(text);
  });
});
