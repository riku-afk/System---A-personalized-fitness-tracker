/**
 * Lifetime counters kept on the profile, so stats and badges do not depend on
 * how much history the app has loaded (it only streams the latest 60 sessions).
 * They count from the day gamification arrived: earlier workouts were never counted.
 */
export interface LifetimeTotals {
  workouts: number;
  sets: number;
  /** Kilograms lifted: reps x weight over every completed set. */
  volume: number;
  /** Time spent in workouts. */
  seconds: number;
}

export const EMPTY_TOTALS: LifetimeTotals = { workouts: 0, sets: 0, volume: 0, seconds: 0 };

export function addWorkout(
  totals: LifetimeTotals,
  workout: { totalSets: number; totalVolume: number; seconds: number },
): LifetimeTotals {
  return {
    workouts: totals.workouts + 1,
    sets: totals.sets + workout.totalSets,
    volume: Math.round(totals.volume + workout.totalVolume),
    seconds: totals.seconds + Math.max(0, Math.round(workout.seconds)),
  };
}

/**
 * The three character stats, derived from the lifetime counters:
 * STR from volume lifted, END from sets and time trained, CON from streaks and showing up.
 * Each is a whole number that rises quickly at first and then slows down.
 */
export interface CharacterStats {
  str: number;
  end: number;
  con: number;
}

export function characterStats(totals: LifetimeTotals, bestStreak: number): CharacterStats {
  const minutes = totals.seconds / 60;
  return {
    str: Math.floor(Math.sqrt(totals.volume / 25)),
    end: Math.floor(Math.sqrt(totals.sets * 2 + minutes / 5)),
    con: Math.floor(2 * Math.max(0, bestStreak) + 3 * Math.sqrt(totals.workouts)),
  };
}
