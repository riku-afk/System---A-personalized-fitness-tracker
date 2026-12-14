import {
  isMuscleId,
  MUSCLE_GROUPS,
  MUSCLE_IDS,
  MUSCLES,
  muscleSlug,
  musclesInGroup,
} from './muscles';

describe('muscles', () => {
  it('every muscle shows on at least one side', () => {
    for (const id of MUSCLE_IDS) {
      expect(muscleSlug(id, 'front') ?? muscleSlug(id, 'back')).toBeDefined();
    }
  });

  it('puts every muscle in exactly one listed group', () => {
    const grouped = MUSCLE_GROUPS.flatMap((g) => musclesInGroup(g.id));
    expect([...grouped].sort()).toEqual([...MUSCLE_IDS].sort());
  });

  it('covers the muscles named in the plan', () => {
    for (const id of [
      'chest',
      'front-delts',
      'biceps',
      'triceps',
      'forearms',
      'abs',
      'obliques',
      'quads',
      'hamstrings',
      'glutes',
      'calves',
      'lats',
      'traps',
      'lower-back',
    ]) {
      expect(isMuscleId(id)).toBe(true);
    }
  });

  it('maps to slugs the anatomy library draws on that side', () => {
    expect(muscleSlug('chest', 'front')).toBe('chest');
    expect(muscleSlug('chest', 'back')).toBeUndefined();
    expect(muscleSlug('glutes', 'back')).toBe('gluteal');
    expect(muscleSlug('lats', 'back')).toBe('upper-back');
    expect(MUSCLES['rear-delts'].slugs).toEqual({ back: 'deltoids' });
  });

  it('rejects unknown ids', () => {
    expect(isMuscleId('pecs')).toBe(false);
    expect(isMuscleId(undefined)).toBe(false);
    expect(isMuscleId('toString')).toBe(false);
  });
});
