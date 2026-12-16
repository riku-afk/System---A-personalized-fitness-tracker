import { emptyWeekPlan } from '@/features/plan/anatomy';
import {
  buildSessionContent,
  createSession,
  toggleSetDone,
  type Session,
} from '@/features/sessions/logic';
import type { PlanDay } from '@/lib/schemas';

import { buildReward, type RewardProfile } from './award';
import { EMPTY_TOTALS } from './totals';

const day: PlanDay = {
  title: 'Push',
  restDay: false,
  exercises: [
    {
      id: 'bench',
      name: 'Bench Press',
      sets: 2,
      reps: 8,
      targetWeight: 50,
      primaryMuscles: ['chest'],
      secondaryMuscles: [],
      order: 0,
    },
  ],
};

// Wednesday 16 Dec 2026.
const START = new Date(2026, 11, 16, 18, 0).getTime();
const NOW = START + 45 * 60_000;
const plan = { ...emptyWeekPlan(), mon: day, tue: day, wed: day };

const finished = (setsDone = 2) => {
  let active = createSession('u', 'wed', day, START);
  for (let i = 0; i < setsDone; i++)
    active = toggleSetDone(active, active.exercises[0].key, i, START);
  return { active, content: buildSessionContent(active)! };
};

const profile = (over: Partial<RewardProfile> = {}): RewardProfile => ({
  xp: 0,
  coins: 0,
  lastRewardDay: 0,
  streak: { current: 0, best: 0, lastWorkoutDate: null },
  totals: EMPTY_TOTALS,
  achievements: {},
  ...over,
});

const priorSession = (daysAgo: number, id: string): Session => {
  const at = new Date(2026, 11, 16 - daysAgo, 18).getTime();
  return {
    id,
    title: 'Push',
    dayOfWeek: daysAgo === 1 ? 'tue' : 'mon',
    exercises: [],
    totalVolume: 800,
    totalSets: 2,
    xpEarned: 0,
    startedAt: at,
    endedAt: at + 3_000_000,
  };
};

describe('buildReward', () => {
  it('rewards a first workout with no streak bonus and the first badges', () => {
    const { active, content } = finished();
    const reward = buildReward({
      active,
      content,
      profile: profile(),
      plan,
      sessions: [],
      now: NOW,
    });

    // 2 sets x 10 + 50 finish + 25 for every planned exercise.
    expect(reward.breakdown).toMatchObject({ total: 95, streakPercent: 0, hitAllPlanned: true });
    expect(reward).toMatchObject({
      xpBefore: 0,
      xpAfter: 95,
      levelBefore: 1,
      levelAfter: 1,
      leveledUp: false,
    });
    expect(reward.unlocked.map((b) => b.id)).toEqual(['first-workout', 'full-plan']);
    expect(reward.patch).toEqual({
      xp: 95,
      level: 1,
      coins: 0,
      lastRewardDay: 20261216,
      streak: { current: 1, best: 1, lastWorkoutDate: '2026-12-16' },
      totals: { workouts: 1, sets: 2, volume: 800, seconds: 2700 },
      achievements: { 'first-workout': '2026-12-16', 'full-plan': '2026-12-16' },
    });
  });

  it('pays coins for the levels gained, and leaves them alone when there is no level-up', () => {
    const { active, content } = finished();
    const up = buildReward({
      active,
      content,
      profile: profile({ xp: 50, coins: 5 }),
      plan,
      sessions: [],
      now: NOW,
    });
    // 50 + 95 = 145 XP: level 2, worth 14 coins.
    expect(up).toMatchObject({ rewarded: true, leveledUp: true, coinsEarned: 14 });
    expect(up.patch).toMatchObject({ coins: 19, lastRewardDay: 20261216 });

    const same = buildReward({ active, content, profile: profile(), plan, sessions: [], now: NOW });
    expect(same.coinsEarned).toBe(0);
    expect(same.patch).toMatchObject({ coins: 0 });
  });

  it('rewards a workout on a later day than the last rewarded one', () => {
    const { active, content } = finished();
    const reward = buildReward({
      active,
      content,
      profile: profile({ lastRewardDay: 20261215 }),
      plan,
      sessions: [],
      now: NOW,
    });
    expect(reward.rewarded).toBe(true);
    expect(reward.patch?.lastRewardDay).toBe(20261216);
  });

  it('gives no XP, coins or progress for a second workout on the same day', () => {
    const { active, content } = finished();
    const reward = buildReward({
      active,
      content,
      profile: profile({ xp: 300, coins: 40, lastRewardDay: 20261216 }),
      plan,
      sessions: [],
      now: NOW,
    });
    expect(reward).toMatchObject({
      rewarded: false,
      coinsEarned: 0,
      xpBefore: 300,
      xpAfter: 300,
      leveledUp: false,
      patch: null,
    });
    expect(reward.breakdown.total).toBe(0);
    expect(reward.unlocked).toEqual([]);
  });

  it('counts a workout finished before the last rewarded day as already rewarded', () => {
    const { active, content } = finished();
    const reward = buildReward({
      active,
      content,
      profile: profile({ lastRewardDay: 20261217 }),
      plan,
      sessions: [],
      now: NOW,
    });
    expect(reward.rewarded).toBe(false);
  });

  it('counts no more sets than the time allows', () => {
    const { active, content } = finished();
    // Both sets were ticked at START; finishing at START leaves 120 s of slack: 12 sets, so 2 count.
    const fast = buildReward({
      active,
      content,
      profile: profile(),
      plan,
      sessions: [],
      now: START,
    });
    expect(fast.breakdown.sets).toBe(2);
  });

  it('adds a streak bonus for the consecutive planned days before today', () => {
    const { active, content } = finished();
    const sessions = [priorSession(1, 'a'), priorSession(2, 'b')];
    const reward = buildReward({
      active,
      content,
      profile: profile({ streak: { current: 2, best: 2, lastWorkoutDate: '2026-12-15' } }),
      plan,
      sessions,
      now: NOW,
    });
    expect(reward.breakdown).toMatchObject({ streakDays: 2, streakPercent: 20, total: 114 });
    expect(reward.patch!.streak).toEqual({ current: 3, best: 3, lastWorkoutDate: '2026-12-16' });
    expect(reward.unlocked.map((b) => b.id)).toContain('streak-3');
  });

  it('reports a level-up and keeps the best streak it already had', () => {
    const { active, content } = finished();
    const reward = buildReward({
      active,
      content,
      profile: profile({ xp: 50, streak: { current: 0, best: 9, lastWorkoutDate: '2026-11-01' } }),
      plan,
      sessions: [],
      now: NOW,
    });
    expect(reward).toMatchObject({ xpAfter: 145, levelBefore: 1, levelAfter: 2, leveledUp: true });
    expect(reward.patch!.level).toBe(2);
    expect(reward.patch!.streak.best).toBe(9);
  });

  it('does not count the workout twice when a retry finds it already in history', () => {
    const { active, content } = finished();
    const once = buildReward({ active, content, profile: profile(), plan, sessions: [], now: NOW });
    const retry = buildReward({
      active,
      content,
      profile: profile(),
      plan,
      sessions: [{ ...content, id: active.id, startedAt: START, endedAt: NOW }],
      now: NOW,
    });
    expect(retry).toEqual(once);
  });

  it('does not re-award badges that are already earned', () => {
    const { active, content } = finished();
    const reward = buildReward({
      active,
      content,
      profile: profile({ achievements: { 'first-workout': '2026-11-01' } }),
      plan,
      sessions: [],
      now: NOW,
    });
    expect(reward.unlocked.map((b) => b.id)).toEqual(['full-plan']);
    expect(reward.patch!.achievements['first-workout']).toBe('2026-11-01');
  });

  it('gives the early bird badge for a workout started before 7 AM', () => {
    const early = new Date(2026, 11, 16, 6, 15).getTime();
    let active = createSession('u', 'wed', day, early);
    active = toggleSetDone(active, active.exercises[0].key, 0, early);
    const reward = buildReward({
      active,
      content: buildSessionContent(active)!,
      profile: profile(),
      plan,
      sessions: [],
      now: early + 1_800_000,
    });
    expect(reward.unlocked.map((b) => b.id)).toContain('early-bird');
  });
});
