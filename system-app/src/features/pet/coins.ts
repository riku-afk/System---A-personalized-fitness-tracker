import { format } from 'date-fns';

import type { PetMood } from '@/features/pet/pet';
import { weekRange } from '@/features/sessions/stats';

/**
 * Where coins come from. Coins are only for Pip: they never turn into XP. `firestore.rules`
 * repeats the most any single reward may be, so change both together.
 */

/** A gift when Pip hatches, enough for a first meal. */
export const WELCOME_COINS = 50;

/** Coins for reaching `level`: a little more each time, never more than 100. */
export function coinsForLevel(level: number): number {
  return Math.min(10 + 2 * Math.max(1, Math.floor(level)), 100);
}

/** Coins for going from `before` up to `after`, counting every level gained on the way. */
export function levelUpCoins(before: number, after: number): number {
  let total = 0;
  for (let level = Math.floor(before) + 1; level <= Math.floor(after); level += 1) {
    total += coinsForLevel(level);
  }
  return total;
}

export type ClaimKind = 'daily' | 'weekly';

export const CLAIM_BASE: Record<ClaimKind, number> = { daily: 15, weekly: 25 };
/** A happy Pip adds a tenth to a quest reward. */
export const HAPPY_BONUS_PERCENT = 10;
/** No single claim is ever worth more than this (the rules enforce it too). */
export const CLAIM_MAX = 30;

export function claimCoins(kind: ClaimKind, mood: PetMood | null): number {
  const base = CLAIM_BASE[kind];
  return mood === 'happy' ? base + Math.round((base * HAPPY_BONUS_PERCENT) / 100) : base;
}

/** `yyyymmdd` as a whole number, in the phone's time zone. */
export function dayNumber(date: Date): number {
  return Number(format(date, 'yyyyMMdd'));
}

export interface ClaimRef {
  /** Document id under `users/{uid}/claims`. */
  id: string;
  kind: ClaimKind;
  /** Quest id from `gamification/quests.ts`. */
  quest: string;
  /** The day for a daily quest, the Monday of the week for a weekly one, as `yyyymmdd`. */
  period: number;
}

export function dailyClaim(quest: string, now: Date): ClaimRef {
  const period = dayNumber(now);
  return { id: `daily-${period}`, kind: 'daily', quest, period };
}

export function weeklyClaim(quest: string, now: Date): ClaimRef {
  const period = dayNumber(weekRange(now).start);
  return { id: `weekly-${period}-${quest}`, kind: 'weekly', quest, period };
}
