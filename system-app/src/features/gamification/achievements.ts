import type { LifetimeTotals } from '@/features/gamification/totals';

/**
 * Badges. They are earned once and stored on the profile (`achievements`:
 * id -> date earned), so they stay earned even after the workout history
 * the app loads has moved on.
 */

export interface AchievementSnapshot {
  totals: LifetimeTotals;
  bestStreak: number;
  level: number;
}

/** Facts about the workout that was just finished, for badges earned by a single session. */
export interface SessionFacts {
  hitAllPlanned: boolean;
  /** Local hour (0-23) the workout started. */
  startHour: number;
}

type Metric = 'workouts' | 'sets' | 'volume' | 'bestStreak' | 'level';
type Special = 'fullPlan' | 'earlyBird';

export interface AchievementDef {
  id: string;
  name: string;
  description: string;
  /** Threshold badges show progress toward `goal` of `metric`. */
  metric?: Metric;
  goal?: number;
  /** One-off badges earned by how a single workout went. */
  special?: Special;
}

const threshold = (
  id: string,
  name: string,
  description: string,
  metric: Metric,
  goal: number,
): AchievementDef => ({ id, name, description, metric, goal });

export const ACHIEVEMENTS: readonly AchievementDef[] = [
  threshold('first-workout', 'First Steps', 'Finish your first workout.', 'workouts', 1),
  threshold('workouts-10', 'Getting Serious', 'Finish 10 workouts.', 'workouts', 10),
  threshold('workouts-25', 'Regular', 'Finish 25 workouts.', 'workouts', 25),
  threshold('workouts-50', 'Dedicated', 'Finish 50 workouts.', 'workouts', 50),
  threshold('workouts-100', 'Centurion', 'Finish 100 workouts.', 'workouts', 100),
  threshold('sets-100', 'Hundred Sets', 'Complete 100 sets.', 'sets', 100),
  threshold('sets-500', 'Five Hundred Sets', 'Complete 500 sets.', 'sets', 500),
  threshold('volume-10t', 'Ten Tonnes', 'Lift 10,000 kg in total.', 'volume', 10_000),
  threshold('volume-100t', 'Hundred Tonnes', 'Lift 100,000 kg in total.', 'volume', 100_000),
  threshold('streak-3', 'On a Roll', 'Train 3 days in a row.', 'bestStreak', 3),
  threshold('streak-7', 'Full Week', 'Train 7 days in a row.', 'bestStreak', 7),
  threshold('streak-14', 'Unbroken', 'Train 14 days in a row.', 'bestStreak', 14),
  threshold('level-5', 'Level 5', 'Reach level 5.', 'level', 5),
  threshold('level-10', 'Level 10', 'Reach level 10.', 'level', 10),
  {
    id: 'full-plan',
    name: 'Plan Complete',
    description: 'Finish every planned exercise in a workout.',
    special: 'fullPlan',
  },
  {
    id: 'early-bird',
    name: 'Early Bird',
    description: 'Start a workout before 7 AM.',
    special: 'earlyBird',
  },
];

export interface AchievementProgress {
  value: number;
  goal: number;
}

function metricValue(metric: Metric, snapshot: AchievementSnapshot): number {
  switch (metric) {
    case 'workouts':
      return snapshot.totals.workouts;
    case 'sets':
      return snapshot.totals.sets;
    case 'volume':
      return snapshot.totals.volume;
    case 'bestStreak':
      return snapshot.bestStreak;
    case 'level':
      return snapshot.level;
  }
}

/** Progress toward a threshold badge, or null for one-off badges. */
export function achievementProgress(
  def: AchievementDef,
  snapshot: AchievementSnapshot,
): AchievementProgress | null {
  if (!def.metric || def.goal === undefined) return null;
  return { value: Math.min(def.goal, metricValue(def.metric, snapshot)), goal: def.goal };
}

function isEarned(
  def: AchievementDef,
  snapshot: AchievementSnapshot,
  facts: SessionFacts,
): boolean {
  if (def.metric && def.goal !== undefined) return metricValue(def.metric, snapshot) >= def.goal;
  if (def.special === 'fullPlan') return facts.hitAllPlanned;
  if (def.special === 'earlyBird') return facts.startHour < 7;
  return false;
}

/** Badges this workout earned that were not already earned. */
export function newlyEarned(
  alreadyEarned: Readonly<Record<string, string>>,
  snapshot: AchievementSnapshot,
  facts: SessionFacts,
): AchievementDef[] {
  return ACHIEVEMENTS.filter((def) => !(def.id in alreadyEarned) && isEarned(def, snapshot, facts));
}
