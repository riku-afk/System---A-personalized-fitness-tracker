import { ACHIEVEMENTS } from '@/features/gamification/achievements';

import { glyphFor } from './AchievementGlyph';

describe('glyphFor', () => {
  it.each([
    ['first-workout', 'workouts'],
    ['workouts-10', 'workouts'],
    ['sets-100', 'sets'],
    ['volume-10000', 'volume'],
    ['streak-7', 'streak'],
    ['level-5', 'level'],
    ['full-plan', 'plan'],
    ['early-bird', 'sunrise'],
  ])('maps %s to %s', (id, glyph) => {
    expect(glyphFor(id)).toBe(glyph);
  });

  it('never falls through to the default for a real achievement', () => {
    const fallbacks = ACHIEVEMENTS.filter(
      (a) =>
        glyphFor(a.id) === 'workouts' && a.id !== 'first-workout' && !a.id.startsWith('workouts-'),
    );
    expect(fallbacks.map((a) => a.id)).toEqual([]);
  });
});
