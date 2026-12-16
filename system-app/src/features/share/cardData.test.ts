import type { Session } from '@/features/sessions/logic';

import {
  DEFAULT_CARD_OPTIONS,
  SHAPE_RATIO,
  buildCardData,
  cardDuration,
  statText,
  type CardProfile,
} from './cardData';

const session: Session = {
  id: 's1',
  title: 'Push Day',
  dayOfWeek: 'mon',
  startedAt: new Date('2026-12-14T18:00:00').getTime(),
  endedAt: new Date('2026-12-14T19:02:00').getTime(),
  totalVolume: 3140.4,
  totalSets: 9,
  xpEarned: 187,
  exercises: [
    {
      exerciseId: 'bench',
      name: 'Bench Press',
      primaryMuscles: ['chest'],
      secondaryMuscles: ['triceps'],
      sets: [{ reps: 8, weight: 60, done: true }],
    },
    {
      exerciseId: 'squat',
      name: 'Squat',
      primaryMuscles: ['quads', 'glutes'],
      secondaryMuscles: [],
      sets: [{ reps: 8, weight: 80, done: true }],
    },
  ],
};

const profile: CardProfile = { username: 'pip_guest', level: 7, streak: { current: 4 } };
const show = DEFAULT_CARD_OPTIONS.show;

describe('cardDuration', () => {
  it('shows minutes under an hour and hours with minutes after that', () => {
    expect(cardDuration(42 * 60)).toEqual({ value: '42', unit: 'min' });
    expect(cardDuration(59 * 60 + 40)).toEqual({ value: '1h 00m' });
    expect(cardDuration(62 * 60)).toEqual({ value: '1h 02m' });
    expect(cardDuration(-5)).toEqual({ value: '0', unit: 'min' });
  });
});

describe('buildCardData', () => {
  it('collects the numbers in a fixed order, with units', () => {
    const data = buildCardData(session, profile, { show });
    expect(data.stats.map(statText)).toEqual([
      'Time 1h 02m',
      'Volume 3,140 kg',
      'Sets 9',
      'XP earned +187',
      'Level 7',
      'Streak 4 days',
    ]);
    expect(data.title).toBe('Push Day');
    expect(data.date).toBe('Monday, 14 December');
  });

  it('lists the primary muscles in body order, with their names', () => {
    const data = buildCardData(session, profile, { show });
    expect(data.muscles).toEqual(['chest', 'quads', 'glutes']);
    expect(data.muscleNames).toBe('Chest, Quads, Glutes');
  });

  it('leaves out whatever is switched off', () => {
    const data = buildCardData(session, profile, {
      show: { ...show, volume: false, xp: false, level: false, streak: false },
    });
    expect(data.stats.map((s) => s.id)).toEqual(['duration', 'sets']);
    expect(data.headline?.id).toBe('duration');
  });

  it('uses volume as the headline when it is shown', () => {
    expect(buildCardData(session, profile, { show }).headline?.id).toBe('volume');
  });

  it('has no headline when every number is off', () => {
    const none = Object.fromEntries(Object.keys(show).map((k) => [k, false])) as typeof show;
    const data = buildCardData(session, profile, { show: none });
    expect(data.stats).toEqual([]);
    expect(data.headline).toBeNull();
    expect(data.summary).toBe('Workout card: Push Day, Monday, 14 December.');
  });

  it('hides the username unless it is switched on', () => {
    expect(buildCardData(session, profile, { show }).username).toBeNull();
    const named = buildCardData(session, profile, { show: { ...show, username: true } });
    expect(named.username).toBe('pip_guest');
    expect(named.summary).toContain('By pip_guest.');
  });

  it('skips numbers that would say nothing', () => {
    const quiet = { ...session, totalVolume: 0, xpEarned: 0 };
    const data = buildCardData(quiet, { ...profile, streak: { current: 0 } }, { show });
    expect(data.stats.map((s) => s.id)).toEqual(['duration', 'sets', 'level']);
  });

  it('does not show XP for a workout that has not synced yet', () => {
    const data = buildCardData(session, profile, { show }, { waiting: true });
    expect(data.stats.map((s) => s.id)).not.toContain('xp');
  });

  it('says "1 day" for a streak of one and works without a profile', () => {
    const one = buildCardData(session, { ...profile, streak: { current: 1 } }, { show });
    expect(one.stats.find((s) => s.id === 'streak')).toMatchObject({ value: '1', unit: 'day' });
    const none = buildCardData(session, null, { show: { ...show, username: true } });
    expect(none.stats.map((s) => s.id)).toEqual(['duration', 'volume', 'sets', 'xp']);
    expect(none.username).toBeNull();
  });
});

describe('shapes', () => {
  it('has a height for every shape', () => {
    expect(SHAPE_RATIO).toEqual({ story: 16 / 9, post: 5 / 4, square: 1 });
  });
});
