import { format } from 'date-fns';

import type { WeekPlan } from '@/features/plan/anatomy';
import { newlyEarned, type AchievementDef } from '@/features/gamification/achievements';
import { levelProgress } from '@/features/gamification/levels';
import { addWorkout, type LifetimeTotals } from '@/features/gamification/totals';
import { dayNumber, levelUpCoins } from '@/features/pet/coins';
import { computeXp, type XpBreakdown } from '@/features/gamification/xp';
import type { ActiveSession, Session } from '@/features/sessions/logic';
import { streakStats } from '@/features/sessions/stats';
import type { SessionContent } from '@/lib/schemas';

/** The parts of the user's profile a finished workout changes. */
export interface RewardProfile {
  xp: number;
  streak: { current: number; best: number; lastWorkoutDate: string | null };
  totals: LifetimeTotals;
  /** Badge id -> `yyyy-MM-dd` earned. */
  achievements: Record<string, string>;
  /** Coins for Pip. */
  coins: number;
  /** `yyyymmdd` of the last day a workout earned rewards, 0 for never. */
  lastRewardDay: number;
}

/** What gets written to `users/{uid}` when a workout is finished. */
export interface ProfilePatch {
  xp: number;
  level: number;
  streak: RewardProfile['streak'];
  totals: LifetimeTotals;
  achievements: Record<string, string>;
  coins: number;
  lastRewardDay: number;
}

export interface Reward {
  /**
   * False when a workout already earned its rewards on this day. The workout is still saved,
   * with no XP and no coins, and the profile is left alone (`patch` is null).
   */
  rewarded: boolean;
  /** Coins for the levels gained. */
  coinsEarned: number;
  breakdown: XpBreakdown;
  xpBefore: number;
  xpAfter: number;
  levelBefore: number;
  levelAfter: number;
  leveledUp: boolean;
  /** Badges earned by this workout. */
  unlocked: AchievementDef[];
  patch: ProfilePatch | null;
}

export interface RewardInput {
  active: ActiveSession;
  /** The workout as it will be saved (built with no XP yet). */
  content: SessionContent;
  profile: RewardProfile;
  plan: WeekPlan;
  /** Saved history, newest first. May already contain this workout (a retry). */
  sessions: readonly Session[];
  /** When the workout finished, epoch ms. */
  now: number;
}

/** What a workout that earns nothing shows. */
const NO_XP: XpBreakdown = {
  sets: 0,
  setsXp: 0,
  sessionBonus: 0,
  planBonus: 0,
  hitAllPlanned: false,
  subtotal: 0,
  streakDays: 0,
  streakPercent: 0,
  streakBonus: 0,
  total: 0,
};

/**
 * Works out everything a finished workout earns: XP (with the streak bonus),
 * the new level, updated streak and lifetime counters, and any new badges.
 * Pure, so the same input always gives the same reward.
 */
export function buildReward({
  active,
  content,
  profile,
  plan,
  sessions,
  now,
}: RewardInput): Reward {
  const date = new Date(now);
  const thisWorkout: Session = {
    ...content,
    id: active.id,
    startedAt: active.startedAt,
    endedAt: now,
  };
  const history = [thisWorkout, ...sessions.filter((s) => s.id !== active.id)];

  // One rewarded workout a day. Any later one that day is kept in history and earns nothing.
  const day = dayNumber(date);
  const xpNow = Math.max(0, Math.floor(profile.xp));
  if (day <= profile.lastRewardDay) {
    const level = levelProgress(xpNow).level;
    return {
      rewarded: false,
      coinsEarned: 0,
      breakdown: NO_XP,
      xpBefore: xpNow,
      xpAfter: xpNow,
      levelBefore: level,
      levelAfter: level,
      leveledUp: false,
      unlocked: [],
      patch: null,
    };
  }

  const streakAfter = streakStats(history, plan, date);
  // The bonus rewards the days you kept going before today, so a first workout earns none.
  const breakdown = computeXp(
    active,
    Math.max(0, streakAfter.current - 1),
    Math.max(0, (now - active.startedAt) / 1000),
  );

  const xpBefore = Math.max(0, Math.floor(profile.xp));
  const xpAfter = xpBefore + breakdown.total;
  const levelBefore = levelProgress(xpBefore).level;
  const levelAfter = levelProgress(xpAfter).level;

  const streak = {
    current: streakAfter.current,
    best: Math.max(profile.streak.best, streakAfter.best, streakAfter.current),
    lastWorkoutDate: format(date, 'yyyy-MM-dd'),
  };
  const totals = addWorkout(profile.totals, {
    totalSets: content.totalSets,
    totalVolume: content.totalVolume,
    seconds: (now - active.startedAt) / 1000,
  });

  const unlocked = newlyEarned(
    profile.achievements,
    { totals, bestStreak: streak.best, level: levelAfter },
    {
      hitAllPlanned: breakdown.hitAllPlanned,
      startHour: new Date(active.startedAt).getHours(),
    },
  );
  const today = format(date, 'yyyy-MM-dd');
  const achievements = {
    ...profile.achievements,
    ...Object.fromEntries(unlocked.map((def) => [def.id, today])),
  };

  const coinsEarned = levelUpCoins(levelBefore, levelAfter);
  return {
    rewarded: true,
    coinsEarned,
    breakdown,
    xpBefore,
    xpAfter,
    levelBefore,
    levelAfter,
    leveledUp: levelAfter > levelBefore,
    unlocked,
    patch: {
      xp: xpAfter,
      level: levelAfter,
      streak,
      totals,
      achievements,
      coins: Math.max(0, Math.floor(profile.coins)) + coinsEarned,
      lastRewardDay: day,
    },
  };
}
