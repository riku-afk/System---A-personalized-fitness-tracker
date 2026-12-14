import { isMuscleId } from '@/lib/muscles';

import {
  EXERCISE_LIBRARY,
  browseExercises,
  exerciseCategory,
  exerciseTargetsGroup,
  searchExercises,
  sectionExercises,
} from './exerciseLibrary';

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

describe('categories', () => {
  const names = (list: readonly { name: string }[]) => list.map((x) => x.name);

  it('lists every exercise under exactly one category in the All view', () => {
    const sections = sectionExercises(EXERCISE_LIBRARY);
    expect(sections.map((s) => s.title)).toEqual([
      'Chest',
      'Shoulders',
      'Arms',
      'Back',
      'Core',
      'Legs',
    ]);
    expect(sections.flatMap((s) => s.data)).toHaveLength(EXERCISE_LIBRARY.length);
    for (const section of sections) {
      for (const ex of section.data) expect(exerciseCategory(ex)).toBe(section.group);
    }
  });

  it('only shows arm exercises under Arms', () => {
    const arms = browseExercises('', 'arms');
    expect(arms.length).toBeGreaterThan(5);
    expect(names(arms)).toEqual(expect.arrayContaining(['Barbell Curl', 'Triceps Pushdown']));
    expect(names(arms)).not.toContain('Barbell Bench Press');
    expect(names(arms)).not.toContain('Back Squat');
    for (const ex of arms) expect(exerciseTargetsGroup(ex, 'arms')).toBe(true);
  });

  it.each(['chest', 'shoulders', 'back', 'core', 'legs'] as const)(
    '%s has exercises and every one trains that group as a primary',
    (group) => {
      const found = browseExercises('', group);
      expect(found.length).toBeGreaterThan(0);
      for (const ex of found) expect(exerciseTargetsGroup(ex, group)).toBe(true);
    },
  );

  it('does not list an exercise under a group it only assists', () => {
    // Pull-ups hit the biceps as a secondary muscle only.
    expect(names(browseExercises('', 'arms'))).not.toContain('Pull-Up');
  });

  it('lists a mixed exercise under every group it trains as a primary', () => {
    // Deadlift: lower back (Back) plus glutes and hamstrings (Legs).
    expect(names(browseExercises('', 'back'))).toContain('Deadlift');
    expect(names(browseExercises('', 'legs'))).toContain('Deadlift');
    expect(names(browseExercises('', 'arms'))).not.toContain('Deadlift');
  });

  it('combines the search text with the category', () => {
    expect(names(browseExercises('curl', 'arms')).every((n) => /curl/i.test(n))).toBe(true);
    expect(browseExercises('curl', 'chest')).toEqual([]);
    expect(browseExercises('bench', 'all').length).toBeGreaterThan(0);
  });

  it('the All filter returns the whole library', () => {
    expect(browseExercises('', 'all')).toHaveLength(EXERCISE_LIBRARY.length);
  });
});
