import {
  claimCoins,
  dailyClaim,
  dayNumber,
  weeklyClaim,
  type ClaimKind,
  type ClaimRef,
} from '@/features/pet/coins';
import { moodOf } from '@/features/pet/pet';
import type { Quest } from '@/features/gamification/quests';
import type { UserProfile } from '@/features/auth/types';

/**
 * Whether a finished quest can be turned into coins. The reward is shown on every quest, so the
 * user knows what it is worth before it is done.
 */
export type QuestClaimState =
  | { status: 'none' }
  | { status: 'locked' | 'claimable' | 'claimed'; claim: ClaimRef; amount: number }
  | { status: 'blocked'; claim: ClaimRef; amount: number; reason: string };

export function questClaimState(
  quest: Quest,
  kind: ClaimKind,
  claimed: Readonly<Record<string, number>>,
  profile: Pick<UserProfile, 'pet' | 'lastRewardDay'> | null,
  now: Date,
): QuestClaimState {
  // Coins are for Pip, so a user without one sees no reward yet.
  if (!profile?.pet) return { status: 'none' };
  const claim = kind === 'daily' ? dailyClaim(quest.id, now) : weeklyClaim(quest.id, now);
  const amount = claimCoins(kind, moodOf(profile.pet, now.getTime()));
  if (claim.id in claimed) return { status: 'claimed', claim, amount: claimed[claim.id] || amount };
  if (!quest.done) return { status: 'locked', claim, amount };
  // The rules pay a daily reward only for a day that had a rewarded workout.
  if (kind === 'daily' && profile.lastRewardDay !== dayNumber(now)) {
    return {
      status: 'blocked',
      claim,
      amount,
      reason: 'Only the first workout of a day earns coins',
    };
  }
  return { status: 'claimable', claim, amount };
}
