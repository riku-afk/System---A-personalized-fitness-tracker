import { isMuscleId } from '@/lib/muscles';

import { EXERCISE_LIBRARY, searchExercises } from './exerciseLibrary';

describe('EXERCISE_LIBRARY', () => {
  it('has about 60 exercises', () => {
    expect(EXERCISE_LIBRARY.length).toBeGreaterThanOrEqual(55);
    expect(EXERCISE_LIBRARY.length).toBeLessThanOrEqual(75);
  });

  it('has unique ids and names', () => {
    const ids = EXERCISE_LIBRARY.map((x) => x.id);
    const names = EXERCISE_LIBRARY.map((x) => x.name.toLowerCase());
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(names).size).toBe(names.length);
  });

  it.each(EXERCISE_LIBRARY.map((x) => [x.name, x] as const))(
    '%s has valid muscle tags',
    (_n, x) => {
      expect(x.primary.length).toBeGreaterThan(0);
      for (const id of [...x.primary, ...x.secondary]) expect(isMuscleId(id)).toBe(true);
      expect(x.primary.filter((m) => x.secondary.includes(m))).toEqual([]);
    },
  );

  it('trains every muscle somewhere as a primary', () => {
    const primaries = new Set(EXERCISE_LIBRARY.flatMap((x) => x.primary));
    for (const id of ['chest', 'lats', 'quads', 'hamstrings', 'glutes', 'calves', 'abs', 'traps']) {
      expect(primaries.has(id as never)).toBe(true);
    }
  });
});

describe('searchExercises', () => {
  it('returns everything for a blank query', () => {
    expect(searchExercises('  ')).toHaveLength(EXERCISE_LIBRARY.length);
  });

  it('matches case-insensitively on the name', () => {
    const names = searchExercises('BENCH').map((x) => x.name);
    expect(names).toContain('Barbell Bench Press');
    expect(names.every((n) => n.toLowerCase().includes('bench'))).toBe(true);
  });

  it('returns nothing for no match', () => {
    expect(searchExercises('zzzz')).toEqual([]);
  });
});
