import {
  findPreset,
  presetDays,
  tunedPresetDays,
  type Preset,
  type Tuning,
} from '@/features/splits/presets';
import type { SplitDays } from '@/lib/schemas';

/**
 * Three steps of beginner, so someone a few months in is not given the plan of someone
 * who walked in last week, then everyone past that.
 */
export type ExperienceLevel = 'beginner-1' | 'beginner-2' | 'beginner-3' | 'experienced';

export const EXPERIENCE_LEVELS: readonly ExperienceLevel[] = [
  'beginner-1',
  'beginner-2',
  'beginner-3',
  'experienced',
];

export function isExperienceLevel(value: unknown): value is ExperienceLevel {
  return EXPERIENCE_LEVELS.includes(value as ExperienceLevel);
}

/**
 * Reads a stored answer. The first version of the walkthrough had a single "beginner", which
 * is what Beginner 2 is now.
 */
export function parseExperienceLevel(value: unknown): ExperienceLevel | undefined {
  if (value === 'beginner') return 'beginner-2';
  return isExperienceLevel(value) ? value : undefined;
}

/** The preset splits that suit each level best, best first. */
export const RECOMMENDED_PRESETS: Record<ExperienceLevel, readonly string[]> = {
  'beginner-1': ['preset-full-body'],
  'beginner-2': ['preset-full-body', 'preset-upper-lower'],
  'beginner-3': ['preset-upper-lower', 'preset-phul', 'preset-full-body'],
  experienced: ['preset-ppl', 'preset-phul', 'preset-arnold', 'preset-bro'],
};

/** How far each beginner level scales the presets down. Experienced lifters get them as they are. */
export const TUNING: Record<Exclude<ExperienceLevel, 'experienced'>, Tuning> = {
  // Learning the movements: a few exercises, two sets, the lightest weights.
  'beginner-1': {
    maxExercises: 4,
    maxSets: 2,
    minReps: 10,
    maxReps: 12,
    weightKg: { barbell: 20, dumbbell: 4, machine: 10, cable: 7.5 },
  },
  // Low volume, standard reps, light weights.
  'beginner-2': {
    maxExercises: 5,
    maxSets: 3,
    minReps: 8,
    maxReps: 12,
    weightKg: { barbell: 20, dumbbell: 5, machine: 15, cable: 10 },
  },
  // Months in: more exercises and sets, some heavier work, and a real working weight.
  'beginner-3': {
    maxExercises: 6,
    maxSets: 4,
    minReps: 6,
    maxReps: 12,
    weightKg: { barbell: 40, dumbbell: 10, machine: 30, cable: 20 },
  },
};

export function recommendedPresets(level: ExperienceLevel): Preset[] {
  return RECOMMENDED_PRESETS[level].flatMap((id) => {
    const preset = findPreset(id);
    return preset ? [preset] : [];
  });
}

/** The recommended splits first, best fit first; the rest keep their order. */
export function sortForLevel(presets: readonly Preset[], level: ExperienceLevel): Preset[] {
  const rank = (id: string) => {
    const index = RECOMMENDED_PRESETS[level].indexOf(id);
    return index === -1 ? Number.MAX_SAFE_INTEGER : index;
  };
  return [...presets].sort((a, b) => rank(a.id) - rank(b.id));
}

export function isRecommended(level: ExperienceLevel | undefined, presetId: string): boolean {
  return level !== undefined && RECOMMENDED_PRESETS[level].includes(presetId);
}

/**
 * The days a level starts with: beginners get the scaled-down version for their step,
 * experienced lifters the split as it is (they set their own weights).
 */
export function daysForLevel(preset: Preset, level: ExperienceLevel): SplitDays {
  return level === 'experienced' ? presetDays(preset) : tunedPresetDays(preset, TUNING[level]);
}

export const LEVEL_COPY: Record<
  ExperienceLevel,
  { label: string; tagline: string; summary: string; points: readonly string[]; splitsNote: string }
> = {
  'beginner-1': {
    label: 'Beginner 1',
    tagline: 'Just starting',
    summary: 'Your first weeks in the gym. Learn the movements first.',
    points: ['4 exercises a day, 2 sets', '10 to 12 reps', 'The lightest weights'],
    splitsNote:
      'Short, easy sessions: four exercises a day, two sets of 10 to 12 reps and the lightest starting weights. Add weight when it feels easy.',
  },
  'beginner-2': {
    label: 'Beginner 2',
    tagline: 'Getting the hang of it',
    summary: 'A few weeks in and the main lifts feel familiar.',
    points: ['5 exercises a day, up to 3 sets', '8 to 12 reps', 'Light starting weights'],
    splitsNote:
      'At most five exercises a day, three sets of 8 to 12 reps and light starting weights. Raise them as you get stronger.',
  },
  'beginner-3': {
    label: 'Beginner 3',
    tagline: 'A few months in',
    summary: 'Training regularly for a few months and ready for more.',
    points: ['6 exercises a day, up to 4 sets', '6 to 12 reps', 'Moderate weights'],
    splitsNote:
      'Up to six exercises a day, four sets of 6 to 12 reps and moderate starting weights. Change the weights to match what you lift now.',
  },
  experienced: {
    label: 'Experienced',
    tagline: 'Years of training',
    summary: 'You train regularly and know your way around the gym.',
    points: ['Normal sets and reps', 'Higher volume splits', 'You set your own weights'],
    splitsNote:
      'These splits use their normal sets and reps. Set your working weights with the Edit button on each exercise.',
  },
};
