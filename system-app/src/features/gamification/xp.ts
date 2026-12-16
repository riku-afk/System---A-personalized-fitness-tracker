import { liveTotals, type ActiveSession } from '@/features/sessions/logic';

/**
 * XP for a finished workout (PLAN.md, M7):
 *   +10 per completed set, +50 for finishing, +25 for hitting every planned exercise,
 *   then +10% per consecutive training day before today, up to +50%.
 * All integer maths, so the Firestore rules can check the same ceiling.
 */

export const XP_PER_SET = 10;
export const XP_SESSION_BONUS = 50;
export const XP_PLAN_BONUS = 25;
/** Percent added per consecutive day, and the most it can add. */
export const STREAK_BONUS_STEP_PERCENT = 10;
export const STREAK_BONUS_CAP_PERCENT = 50;

/** Most sets that can earn XP in one workout, however many are ticked. */
export const MAX_XP_SETS = 40;
/** Seconds of training each XP-earning set needs, with some slack for the first sets. */
export const SECONDS_PER_XP_SET = 10;
export const XP_SET_SLACK_SECONDS = 120;

/**
 * Sets that count towards XP: at most 40, and no more than the time spent allows (one per 10
 * seconds, plus two minutes of slack), so ticking a long list of sets in a few seconds earns
 * nothing extra. The rules check the same limit against the server's clock.
 */
export function xpSets(totalSets: number, seconds: number): number {
  const byTime = Math.floor((Math.max(0, seconds) + XP_SET_SLACK_SECONDS) / SECONDS_PER_XP_SET);
  return Math.max(0, Math.min(totalSets, MAX_XP_SETS, byTime));
}

/**
 * Most XP one workout can award for `totalSets` sets: every bonus, at the full streak bonus.
 * `firestore.rules` enforces the same formula on `xpEarned`.
 */
export function maxXpForSets(totalSets: number): number {
  return Math.floor(((totalSets * XP_PER_SET + XP_SESSION_BONUS + XP_PLAN_BONUS) * 3) / 2);
}

/**
 * True when the workout came from a plan and every planned exercise was done in full:
 * not skipped, with at least as many sets ticked as planned. Freeform workouts never qualify.
 */
export function hitAllPlanned(session: ActiveSession): boolean {
  const planned = session.exercises.filter((e) => e.fromPlan === true);
  if (planned.length === 0) return false;
  return planned.every((e) => !e.skipped && e.sets.filter((s) => s.done).length >= e.targetSets);
}

export function streakBonusPercent(priorStreakDays: number): number {
  const days = Math.max(0, Math.floor(priorStreakDays));
  return Math.min(STREAK_BONUS_CAP_PERCENT, days * STREAK_BONUS_STEP_PERCENT);
}

export interface XpBreakdown {
  sets: number;
  setsXp: number;
  sessionBonus: number;
  planBonus: number;
  hitAllPlanned: boolean;
  subtotal: number;
  /** Consecutive training days before today that earned the bonus. */
  streakDays: number;
  streakPercent: number;
  streakBonus: number;
  total: number;
}

/**
 * XP for this workout. `priorStreakDays` is the streak as it stood before today. `seconds` is how
 * long the workout took; leave it out to count every set (the caps on sets still apply).
 */
export function computeXp(
  session: ActiveSession,
  priorStreakDays: number,
  seconds: number = Number.POSITIVE_INFINITY,
): XpBreakdown {
  const { totalSets: ticked } = liveTotals(session);
  const totalSets = xpSets(ticked, seconds);
  const all = hitAllPlanned(session);
  const setsXp = totalSets * XP_PER_SET;
  const sessionBonus = totalSets > 0 ? XP_SESSION_BONUS : 0;
  const planBonus = all && totalSets > 0 ? XP_PLAN_BONUS : 0;
  const subtotal = setsXp + sessionBonus + planBonus;
  const streakPercent = streakBonusPercent(priorStreakDays);
  const total = Math.floor((subtotal * (100 + streakPercent)) / 100);
  return {
    sets: totalSets,
    setsXp,
    sessionBonus,
    planBonus,
    hitAllPlanned: all && totalSets > 0,
    subtotal,
    streakDays: Math.max(0, Math.floor(priorStreakDays)),
    streakPercent,
    streakBonus: total - subtotal,
    total,
  };
}
