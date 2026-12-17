import { EXERCISE_LIBRARY } from './exerciseLibrary';
import {
  blankExercise,
  exerciseFromLibrary,
  exercisesMissingWeight,
  formatMuscles,
  formatPrescription,
  moveItem,
  parseNumberInput,
} from './exercises';
import { planExerciseSchema } from '@/lib/schemas';

describe('exerciseFromLibrary', () => {
  it('builds a valid 3 x 10 plan exercise for every library entry', () => {
    for (const entry of EXERCISE_LIBRARY) {
      const result = planExerciseSchema.safeParse(exerciseFromLibrary(entry));
      expect(result.success).toBe(true);
    }
  });

  it('gives each exercise its own id and copies the muscle lists', () => {
    const [entry] = EXERCISE_LIBRARY;
    const a = exerciseFromLibrary(entry);
    const b = exerciseFromLibrary(entry);
    expect(a.id).not.toBe(b.id);
    a.primaryMuscles.push('calves');
    expect(entry.primary).not.toContain('calves');
  });
});

it('a blank exercise is not valid until filled in', () => {
  expect(planExerciseSchema.safeParse(blankExercise()).success).toBe(false);
});

describe('formatPrescription', () => {
  it('shows sets x reps and the weight when set', () => {
    expect(formatPrescription({ sets: 3, reps: 10, targetWeight: 60 })).toBe('3 × 10 · 60 kg');
    expect(formatPrescription({ sets: 4, reps: 8 })).toBe('4 × 8');
    expect(formatPrescription({ sets: 4, reps: 8, targetWeight: 0 })).toBe('4 × 8');
  });
});

it('formatMuscles joins labels', () => {
  expect(formatMuscles(['chest', 'front-delts'])).toBe('Chest, Front delts');
  expect(formatMuscles([])).toBe('');
});

describe('moveItem', () => {
  it('moves forward and backward', () => {
    expect(moveItem(['a', 'b', 'c'], 0, 2)).toEqual(['b', 'c', 'a']);
    expect(moveItem(['a', 'b', 'c'], 2, 0)).toEqual(['c', 'a', 'b']);
  });

  it('ignores out-of-range or no-op moves without mutating', () => {
    const list = ['a', 'b'];
    expect(moveItem(list, 0, 5)).toEqual(['a', 'b']);
    expect(moveItem(list, -1, 0)).toEqual(['a', 'b']);
    expect(moveItem(list, 1, 1)).toEqual(['a', 'b']);
    expect(list).toEqual(['a', 'b']);
  });
});

describe('parseNumberInput', () => {
  it('treats blank as not entered', () => {
    expect(parseNumberInput('')).toBeUndefined();
    expect(parseNumberInput('   ')).toBeUndefined();
  });

  it('parses integers and decimals, accepting a comma', () => {
    expect(parseNumberInput('12')).toBe(12);
    expect(parseNumberInput('12.5')).toBe(12.5);
    expect(parseNumberInput('12,5')).toBe(12.5);
  });

  it('returns NaN for junk so the schema rejects it', () => {
    expect(parseNumberInput('abc')).toBeNaN();
  });
});

describe('exercisesMissingWeight', () => {
  it('lists weighted library exercises with no kg, and skips bodyweight and custom ones', () => {
    expect(
      exercisesMissingWeight([
        { name: 'Barbell Bench Press' },
        { name: 'Barbell Row', targetWeight: 0 },
        { name: 'Dumbbell Fly', targetWeight: 12 },
        { name: 'Push-Up' },
        { name: 'My own cable thing' },
      ]),
    ).toEqual(['Barbell Bench Press', 'Barbell Row']);
  });
});
