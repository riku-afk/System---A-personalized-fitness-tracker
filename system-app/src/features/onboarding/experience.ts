import type { SplitDays } from '@/lib/schemas';
import { beginnerPresetDays, findPreset, presetDays, type Preset } from '@/features/splits/presets';

export type ExperienceLevel = 'beginner' | 'experienced';

export const EXPERIENCE_LEVELS: readonly ExperienceLevel[] = ['beginner', 'experienced'];

export function isExperienceLevel(value: unknown): value is ExperienceLevel {
  return value === 'beginner' || value === 'experienced';
}

/** The preset splits that suit each level best, best first. */
export const RECOMMENDED_PRESETS: Record<ExperienceLevel, readonly string[]> = {
  beginner: ['preset-full-body', 'preset-upper-lower'],
  experienced: ['preset-ppl', 'preset-phul', 'preset-arnold', 'preset-bro'],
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
 * The days a level starts with. Beginners get the low-volume version (fewer exercises and
 * sets, standard reps, light weights); experienced lifters get the split as it is, and set
 * their own working weights.
 */
export function daysForLevel(preset: Preset, level: ExperienceLevel): SplitDays {
  return level === 'beginner' ? beginnerPresetDays(preset) : presetDays(preset);
}

export const LEVEL_COPY: Record<
  ExperienceLevel,
  { title: string; summary: string; points: readonly string[]; splitsNote: string }
> = {
  beginner: {
    title: 'Beginner',
    summary: 'New to lifting, or coming back after a long break.',
    points: ['Low volume: 2 to 3 sets', 'Standard 8 to 12 reps', 'Light starting weights'],
    splitsNote:
      'These splits are set up for you: at most five exercises a day, three sets of 8 to 12 reps and light starting weights. Raise them as you get stronger.',
  },
  experienced: {
    title: 'Experienced',
    summary: 'You train regularly and know your way around the gym.',
    points: ['Normal sets and reps', 'Higher volume splits', 'You set your own weights'],
    splitsNote:
      'These splits use their normal sets and reps. Set your working weights with the Edit button on each exercise.',
  },
};
