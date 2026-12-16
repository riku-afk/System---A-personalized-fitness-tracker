import type { Quest } from '@/features/gamification/quests';

import { questClaimState } from './claimState';
import { newPet } from './pet';

// Wednesday 16 Dec 2026, midday.
const NOW = new Date(2026, 11, 16, 12, 0);
const quest = (over: Partial<Quest> = {}): Quest => ({
  id: 'daily-workout',
  title: "Complete today's workout",
  detail: '',
  progress: 1,
  goal: 1,
  done: true,
  ...over,
});
const profile = (lastRewardDay = 20261216) => ({
  pet: newPet('Pip', NOW.getTime()),
  lastRewardDay,
});

describe('questClaimState', () => {
  it('shows nothing until Pip has hatched', () => {
    expect(questClaimState(quest(), 'daily', {}, { pet: null, lastRewardDay: 0 }, NOW)).toEqual({
      status: 'none',
    });
    expect(questClaimState(quest(), 'daily', {}, null, NOW)).toEqual({ status: 'none' });
  });

  it('is locked, with the reward on show, until the quest is done', () => {
    expect(questClaimState(quest({ done: false }), 'daily', {}, profile(), NOW)).toMatchObject({
      status: 'locked',
      amount: 17,
    });
  });

  it('can be claimed once the quest is done', () => {
    expect(questClaimState(quest(), 'daily', {}, profile(), NOW)).toMatchObject({
      status: 'claimable',
      amount: 17,
      claim: { id: 'daily-20261216', kind: 'daily', period: 20261216 },
    });
  });

  it('pays a weekly quest more, tied to the week and the quest', () => {
    const weekly = quest({ id: 'weekly-sets' });
    expect(questClaimState(weekly, 'weekly', {}, profile(), NOW)).toMatchObject({
      status: 'claimable',
      amount: 28,
      claim: { id: 'weekly-20261214-weekly-sets' },
    });
  });

  it('is claimed once, even if the quest changes later', () => {
    const claimed = { 'daily-20261216': 15 };
    expect(questClaimState(quest(), 'daily', claimed, profile(), NOW)).toMatchObject({
      status: 'claimed',
      amount: 15,
    });
    expect(questClaimState(quest({ done: false }), 'daily', claimed, profile(), NOW).status).toBe(
      'claimed',
    );
  });

  it('is blocked for a daily quest when today had no rewarded workout', () => {
    expect(questClaimState(quest(), 'daily', {}, profile(20261215), NOW)).toMatchObject({
      status: 'blocked',
    });
  });

  it('does not ask a weekly quest for a rewarded workout today', () => {
    expect(
      questClaimState(quest({ id: 'weekly-sets' }), 'weekly', {}, profile(20261215), NOW).status,
    ).toBe('claimable');
  });
});
