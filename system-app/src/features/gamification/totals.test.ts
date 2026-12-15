import { addWorkout, characterStats, EMPTY_TOTALS } from './totals';

describe('addWorkout', () => {
  it('adds one workout to the lifetime counters', () => {
    const once = addWorkout(EMPTY_TOTALS, { totalSets: 12, totalVolume: 4000.4, seconds: 3000.6 });
    expect(once).toEqual({ workouts: 1, sets: 12, volume: 4000, seconds: 3001 });
    expect(addWorkout(once, { totalSets: 3, totalVolume: 100, seconds: -5 })).toEqual({
      workouts: 2,
      sets: 15,
      volume: 4100,
      seconds: 3001,
    });
  });

  it('does not change the totals it was given', () => {
    addWorkout(EMPTY_TOTALS, { totalSets: 1, totalVolume: 1, seconds: 1 });
    expect(EMPTY_TOTALS).toEqual({ workouts: 0, sets: 0, volume: 0, seconds: 0 });
  });
});

describe('characterStats', () => {
  it('starts everyone at zero', () => {
    expect(characterStats(EMPTY_TOTALS, 0)).toEqual({ str: 0, end: 0, con: 0 });
  });

  it('derives each stat from its counters', () => {
    const stats = characterStats({ workouts: 16, sets: 200, volume: 10_000, seconds: 36_000 }, 7);
    expect(stats.str).toBe(20); // sqrt(10000 / 25)
    expect(stats.end).toBe(22); // sqrt(400 + 600 min / 5)
    expect(stats.con).toBe(26); // 14 + 3 * 4
  });

  it('only ever goes up as totals grow', () => {
    let previous = characterStats(EMPTY_TOTALS, 0);
    for (let i = 1; i <= 20; i++) {
      const next = characterStats(
        { workouts: i, sets: i * 15, volume: i * 3000, seconds: i * 3000 },
        Math.floor(i / 3),
      );
      expect(next.str).toBeGreaterThanOrEqual(previous.str);
      expect(next.end).toBeGreaterThanOrEqual(previous.end);
      expect(next.con).toBeGreaterThanOrEqual(previous.con);
      previous = next;
    }
  });
});
