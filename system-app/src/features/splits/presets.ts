import { EXERCISE_LIBRARY, type Equipment } from '@/features/plan/exerciseLibrary';
import { newId } from '@/lib/ids';
import type { DayKey } from '@/lib/dates';
import type { PlanDay, SplitDays } from '@/lib/schemas';

/**
 * Built-in splits. They ship with the app (no Firestore reads, nothing to
 * moderate) and cannot be voted on or reported. Exercises reference the
 * library by id, so muscle tags always match what the plan editor uses.
 */

/** [library id, sets, reps] */
type Entry = readonly [string, number, number];
type PresetDay = { title: string; entries: readonly Entry[] };

export interface Preset {
  id: string;
  name: string;
  description: string;
  /** Training days per week, for the list subtitle. */
  daysPerWeek: number;
  days: Partial<Record<DayKey, PresetDay>>;
}

const PUSH: PresetDay = {
  title: 'Push',
  entries: [
    ['barbell-bench-press', 4, 8],
    ['overhead-press', 3, 8],
    ['incline-dumbbell-press', 3, 10],
    ['lateral-raise', 3, 15],
    ['triceps-pushdown', 3, 12],
    ['overhead-triceps-extension', 3, 12],
  ],
};
const PULL: PresetDay = {
  title: 'Pull',
  entries: [
    ['deadlift', 3, 5],
    ['pull-up', 3, 8],
    ['barbell-row', 3, 8],
    ['seated-cable-row', 3, 12],
    ['face-pull', 3, 15],
    ['barbell-curl', 3, 10],
    ['hammer-curl', 3, 12],
  ],
};
const LEGS: PresetDay = {
  title: 'Legs',
  entries: [
    ['back-squat', 4, 6],
    ['romanian-deadlift', 3, 8],
    ['leg-press', 3, 12],
    ['lying-leg-curl', 3, 12],
    ['leg-extension', 3, 12],
    ['standing-calf-raise', 4, 15],
  ],
};

export const PRESETS: readonly Preset[] = [
  {
    id: 'preset-ppl',
    name: 'Push / Pull / Legs',
    description:
      'Six days a week: push, pull and legs, twice each. A classic for building size with plenty of volume.',
    daysPerWeek: 6,
    days: { mon: PUSH, tue: PULL, wed: LEGS, thu: PUSH, fri: PULL, sat: LEGS },
  },
  {
    id: 'preset-arnold',
    name: 'Arnold Split',
    description:
      'Chest and back, shoulders and arms, then legs, run twice a week. High volume, aimed at experienced lifters.',
    daysPerWeek: 6,
    days: (() => {
      const chestBack: PresetDay = {
        title: 'Chest & Back',
        entries: [
          ['barbell-bench-press', 4, 8],
          ['incline-dumbbell-press', 3, 10],
          ['dumbbell-fly', 3, 12],
          ['pull-up', 4, 8],
          ['barbell-row', 4, 8],
          ['dumbbell-row', 3, 10],
        ],
      };
      const shouldersArms: PresetDay = {
        title: 'Shoulders & Arms',
        entries: [
          ['overhead-press', 4, 8],
          ['lateral-raise', 3, 15],
          ['rear-delt-fly', 3, 15],
          ['barbell-curl', 3, 10],
          ['incline-dumbbell-curl', 3, 12],
          ['skull-crusher', 3, 10],
          ['triceps-pushdown', 3, 12],
        ],
      };
      return {
        mon: chestBack,
        tue: shouldersArms,
        wed: LEGS,
        thu: chestBack,
        fri: shouldersArms,
        sat: LEGS,
      };
    })(),
  },
  {
    id: 'preset-upper-lower',
    name: 'Upper / Lower',
    description:
      'Four days a week alternating upper and lower body. Balanced, and easy to fit around a busy week.',
    daysPerWeek: 4,
    days: (() => {
      const upper: PresetDay = {
        title: 'Upper',
        entries: [
          ['barbell-bench-press', 4, 8],
          ['barbell-row', 4, 8],
          ['overhead-press', 3, 10],
          ['lat-pulldown', 3, 10],
          ['dumbbell-curl', 3, 12],
          ['triceps-pushdown', 3, 12],
        ],
      };
      const lower: PresetDay = {
        title: 'Lower',
        entries: [
          ['back-squat', 4, 6],
          ['romanian-deadlift', 3, 8],
          ['leg-press', 3, 12],
          ['seated-leg-curl', 3, 12],
          ['standing-calf-raise', 4, 15],
          ['cable-crunch', 3, 12],
        ],
      };
      return { mon: upper, tue: lower, thu: upper, fri: lower };
    })(),
  },
  {
    id: 'preset-bro',
    name: 'Bro Split',
    description:
      'One muscle group a day, five days a week. Lots of focus on each muscle, once a week.',
    daysPerWeek: 5,
    days: {
      mon: {
        title: 'Chest',
        entries: [
          ['barbell-bench-press', 4, 8],
          ['incline-dumbbell-press', 4, 10],
          ['dumbbell-fly', 3, 12],
          ['cable-crossover', 3, 15],
          ['chest-dip', 3, 10],
        ],
      },
      tue: {
        title: 'Back',
        entries: [
          ['deadlift', 3, 5],
          ['pull-up', 4, 8],
          ['barbell-row', 4, 8],
          ['seated-cable-row', 3, 12],
          ['straight-arm-pulldown', 3, 15],
        ],
      },
      wed: {
        title: 'Shoulders',
        entries: [
          ['overhead-press', 4, 8],
          ['arnold-press', 3, 10],
          ['lateral-raise', 4, 15],
          ['rear-delt-fly', 3, 15],
          ['barbell-shrug', 3, 12],
        ],
      },
      thu: {
        title: 'Arms',
        entries: [
          ['barbell-curl', 4, 10],
          ['hammer-curl', 3, 12],
          ['preacher-curl', 3, 12],
          ['close-grip-bench-press', 4, 8],
          ['skull-crusher', 3, 10],
          ['triceps-pushdown', 3, 12],
        ],
      },
      fri: LEGS,
    },
  },
  {
    id: 'preset-full-body',
    name: 'Full Body 3x',
    description:
      'Three full-body sessions a week with a rest day between each. Ideal for beginners and busy schedules.',
    daysPerWeek: 3,
    days: (() => {
      const session = (title: string, lift: string, press: string, pull: string): PresetDay => ({
        title,
        entries: [
          [lift, 3, 8],
          [press, 3, 8],
          [pull, 3, 8],
          ['romanian-deadlift', 3, 10],
          ['lateral-raise', 3, 12],
          ['cable-crunch', 3, 12],
        ],
      });
      return {
        mon: session('Full Body A', 'back-squat', 'barbell-bench-press', 'barbell-row'),
        wed: session('Full Body B', 'leg-press', 'overhead-press', 'lat-pulldown'),
        fri: session('Full Body C', 'front-squat', 'incline-dumbbell-press', 'seated-cable-row'),
      };
    })(),
  },
  {
    id: 'preset-phul',
    name: 'PHUL',
    description:
      'Power Hypertrophy Upper Lower: two heavy days for strength and two higher-rep days for size.',
    daysPerWeek: 4,
    days: {
      mon: {
        title: 'Upper Power',
        entries: [
          ['barbell-bench-press', 4, 5],
          ['barbell-row', 4, 5],
          ['overhead-press', 3, 6],
          ['pull-up', 3, 6],
          ['barbell-curl', 3, 8],
          ['skull-crusher', 3, 8],
        ],
      },
      tue: {
        title: 'Lower Power',
        entries: [
          ['back-squat', 4, 5],
          ['deadlift', 3, 5],
          ['leg-press', 3, 10],
          ['lying-leg-curl', 3, 8],
          ['standing-calf-raise', 4, 10],
        ],
      },
      thu: {
        title: 'Upper Hypertrophy',
        entries: [
          ['incline-dumbbell-press', 4, 10],
          ['dumbbell-fly', 3, 12],
          ['seated-cable-row', 4, 10],
          ['lat-pulldown', 3, 12],
          ['lateral-raise', 3, 15],
          ['dumbbell-curl', 3, 12],
          ['triceps-pushdown', 3, 12],
        ],
      },
      fri: {
        title: 'Lower Hypertrophy',
        entries: [
          ['front-squat', 3, 10],
          ['walking-lunge', 3, 12],
          ['leg-extension', 3, 15],
          ['seated-leg-curl', 3, 12],
          ['seated-calf-raise', 4, 15],
        ],
      },
    },
  },
];

export function findPreset(id: string): Preset | undefined {
  return PRESETS.find((preset) => preset.id === id);
}

const LIBRARY_BY_ID = new Map(EXERCISE_LIBRARY.map((entry) => [entry.id, entry]));

function buildDay(day: PresetDay, beginner = false): PlanDay {
  const entries = beginner ? day.entries.slice(0, BEGINNER_MAX_EXERCISES) : day.entries;
  return {
    title: day.title,
    restDay: false,
    exercises: entries.map(([libraryId, sets, reps], order) => {
      const entry = LIBRARY_BY_ID.get(libraryId);
      if (!entry) throw new Error(`Preset references unknown exercise "${libraryId}"`);
      const exercise = {
        id: newId(),
        name: entry.name,
        sets: beginner ? Math.min(sets, BEGINNER_MAX_SETS) : sets,
        reps: beginner ? Math.min(BEGINNER_MAX_REPS, Math.max(BEGINNER_MIN_REPS, reps)) : reps,
        primaryMuscles: [...entry.primary],
        secondaryMuscles: [...entry.secondary],
        order,
      };
      const weight = beginner ? BEGINNER_START_KG[entry.equipment] : undefined;
      return weight === undefined ? exercise : { ...exercise, targetWeight: weight };
    }),
  };
}

/** A preset's days as plan days, with fresh exercise ids each call. */
export function presetDays(preset: Preset): SplitDays {
  const days: SplitDays = {};
  for (const [key, day] of Object.entries(preset.days) as [DayKey, PresetDay][]) {
    days[key] = buildDay(day);
  }
  return days;
}

// ---- The beginner version of a preset ---------------------------------------------

/** Low volume: a handful of exercises a day and at most three sets of each. */
const BEGINNER_MAX_EXERCISES = 5;
const BEGINNER_MAX_SETS = 3;
/** Standard reps: heavy fives become eights, high-rep burnouts become twelves. */
const BEGINNER_MIN_REPS = 8;
const BEGINNER_MAX_REPS = 12;
/** Light starting weights in kg: an empty bar, small dumbbells, a low stack. Bodyweight has none. */
const BEGINNER_START_KG: Partial<Record<Equipment, number>> = {
  barbell: 20,
  dumbbell: 5,
  machine: 15,
  cable: 10,
};

/**
 * The same split for someone new to lifting: low volume (at most five exercises of at most
 * three sets), standard 8 to 12 reps and light starting weights, across every workout.
 */
export function beginnerPresetDays(preset: Preset): SplitDays {
  const days: SplitDays = {};
  for (const [key, day] of Object.entries(preset.days) as [DayKey, PresetDay][]) {
    days[key] = buildDay(day, true);
  }
  return days;
}
