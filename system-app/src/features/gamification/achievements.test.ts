import { ACHIEVEMENTS, achievementProgress, newlyEarned } from './achievements';
import { EMPTY_TOTALS } from './totals';

const snapshot = (over: Partial<Parameters<typeof newlyEarned>[1]> = {}) => ({
  totals: EMPTY_TOTALS,
  bestStreak: 0,
  level: 1,
  ...over,
});
const facts = { hitAllPlanned: false, startHour: 18 };
const ids = (list: { id: string }[]) => list.map((a) => a.id);
const def = (id: string) => ACHIEVEMENTS.find((a) => a.id === id)!;

describe('ACHIEVEMENTS', () => {
  it('has unique ids and every badge is either a threshold or a special', () => {
    expect(new Set(ids([...ACHIEVEMENTS])).size).toBe(ACHIEVEMENTS.length);
    for (const a of ACHIEVEMENTS) {
      expect(Boolean(a.metric) !== Boolean(a.special)).toBe(true);
    }
  });
});

describe('newlyEarned', () => {
  it('awards nothing before the first workout', () => {
    expect(newlyEarned({}, snapshot(), facts)).toEqual([]);
  });

  it('awards threshold badges once the counter reaches the goal', () => {
    const totals = { workouts: 10, sets: 100, volume: 10_000, seconds: 0 };
    expect(ids(newlyEarned({}, snapshot({ totals }), facts))).toEqual([
      'first-workout',
      'workouts-10',
      'sets-100',
      'volume-10t',
    ]);
  });

  it('awards streak and level badges', () => {
    expect(ids(newlyEarned({}, snapshot({ bestStreak: 7, level: 5 }), facts))).toEqual([
      'streak-3',
      'streak-7',
      'level-5',
    ]);
  });

  it('skips badges already earned', () => {
    const totals = { ...EMPTY_TOTALS, workouts: 1 };
    expect(newlyEarned({ 'first-workout': '2026-12-01' }, snapshot({ totals }), facts)).toEqual([]);
  });

  it('awards the one-session specials from the workout facts', () => {
    expect(ids(newlyEarned({}, snapshot(), { hitAllPlanned: true, startHour: 6 }))).toEqual([
      'full-plan',
      'early-bird',
    ]);
    expect(ids(newlyEarned({}, snapshot(), { hitAllPlanned: false, startHour: 7 }))).toEqual([]);
  });
});

describe('achievementProgress', () => {
  it('reports value toward the goal, capped at the goal', () => {
    const totals = { ...EMPTY_TOTALS, sets: 40 };
    expect(achievementProgress(def('sets-100'), snapshot({ totals }))).toEqual({
      value: 40,
      goal: 100,
    });
    expect(
      achievementProgress(def('sets-100'), snapshot({ totals: { ...totals, sets: 900 } })),
    ).toEqual({
      value: 100,
      goal: 100,
    });
  });

  it('has none for special badges', () => {
    expect(achievementProgress(def('early-bird'), snapshot())).toBeNull();
  });
});
