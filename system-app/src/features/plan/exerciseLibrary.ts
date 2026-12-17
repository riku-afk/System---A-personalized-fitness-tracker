import { MUSCLES, MUSCLE_GROUPS, type MuscleGroup, type MuscleId } from '@/lib/muscles';

export type Equipment = 'barbell' | 'dumbbell' | 'machine' | 'cable' | 'bodyweight';

export interface LibraryExercise {
  /** Stable slug, unique within the library. */
  id: string;
  name: string;
  equipment: Equipment;
  primary: MuscleId[];
  secondary: MuscleId[];
}

const e = (
  id: string,
  name: string,
  equipment: Equipment,
  primary: MuscleId[],
  secondary: MuscleId[] = [],
): LibraryExercise => ({ id, name, equipment, primary, secondary });

/** Starter exercises with muscle tags. Users can also add custom exercises to a plan. */
export const EXERCISE_LIBRARY: readonly LibraryExercise[] = [
  // Chest
  e('barbell-bench-press', 'Barbell Bench Press', 'barbell', ['chest'], ['front-delts', 'triceps']),
  e(
    'incline-barbell-bench-press',
    'Incline Barbell Bench Press',
    'barbell',
    ['chest', 'front-delts'],
    ['triceps'],
  ),
  e(
    'dumbbell-bench-press',
    'Dumbbell Bench Press',
    'dumbbell',
    ['chest'],
    ['front-delts', 'triceps'],
  ),
  e(
    'incline-dumbbell-press',
    'Incline Dumbbell Press',
    'dumbbell',
    ['chest', 'front-delts'],
    ['triceps'],
  ),
  e('dumbbell-fly', 'Dumbbell Fly', 'dumbbell', ['chest'], ['front-delts']),
  e('cable-crossover', 'Cable Crossover', 'cable', ['chest'], ['front-delts']),
  e('machine-chest-press', 'Machine Chest Press', 'machine', ['chest'], ['front-delts', 'triceps']),
  e('push-up', 'Push-Up', 'bodyweight', ['chest'], ['front-delts', 'triceps', 'abs']),
  e('chest-dip', 'Chest Dip', 'bodyweight', ['chest'], ['triceps', 'front-delts']),

  // Shoulders
  e(
    'overhead-press',
    'Overhead Press',
    'barbell',
    ['front-delts'],
    ['side-delts', 'triceps', 'traps'],
  ),
  e(
    'dumbbell-shoulder-press',
    'Dumbbell Shoulder Press',
    'dumbbell',
    ['front-delts', 'side-delts'],
    ['triceps'],
  ),
  e('arnold-press', 'Arnold Press', 'dumbbell', ['front-delts', 'side-delts'], ['triceps']),
  e('lateral-raise', 'Lateral Raise', 'dumbbell', ['side-delts'], ['traps']),
  e('cable-lateral-raise', 'Cable Lateral Raise', 'cable', ['side-delts']),
  e('front-raise', 'Front Raise', 'dumbbell', ['front-delts'], ['side-delts']),
  e('rear-delt-fly', 'Rear Delt Fly', 'dumbbell', ['rear-delts'], ['upper-back']),
  e('face-pull', 'Face Pull', 'cable', ['rear-delts'], ['traps', 'upper-back']),
  e('upright-row', 'Upright Row', 'barbell', ['side-delts', 'traps'], ['biceps']),
  e('barbell-shrug', 'Barbell Shrug', 'barbell', ['traps'], ['forearms']),
  e('dumbbell-shrug', 'Dumbbell Shrug', 'dumbbell', ['traps'], ['forearms']),

  // Back
  e(
    'deadlift',
    'Deadlift',
    'barbell',
    ['lower-back', 'glutes', 'hamstrings'],
    ['traps', 'forearms', 'quads', 'lats'],
  ),
  e('pull-up', 'Pull-Up', 'bodyweight', ['lats'], ['biceps', 'forearms', 'upper-back']),
  e('chin-up', 'Chin-Up', 'bodyweight', ['lats', 'biceps'], ['forearms', 'upper-back']),
  e('lat-pulldown', 'Lat Pulldown', 'cable', ['lats'], ['biceps', 'upper-back']),
  e(
    'barbell-row',
    'Barbell Row',
    'barbell',
    ['upper-back', 'lats'],
    ['biceps', 'rear-delts', 'lower-back'],
  ),
  e(
    'dumbbell-row',
    'One-Arm Dumbbell Row',
    'dumbbell',
    ['lats'],
    ['biceps', 'upper-back', 'rear-delts'],
  ),
  e(
    'seated-cable-row',
    'Seated Cable Row',
    'cable',
    ['upper-back', 'lats'],
    ['biceps', 'rear-delts'],
  ),
  e('t-bar-row', 'T-Bar Row', 'barbell', ['upper-back', 'lats'], ['biceps', 'rear-delts']),
  e('straight-arm-pulldown', 'Straight-Arm Pulldown', 'cable', ['lats'], ['triceps']),
  e('back-extension', 'Back Extension', 'bodyweight', ['lower-back'], ['glutes', 'hamstrings']),
  e('good-morning', 'Good Morning', 'barbell', ['hamstrings', 'lower-back'], ['glutes']),

  // Arms
  e('barbell-curl', 'Barbell Curl', 'barbell', ['biceps'], ['forearms']),
  e('dumbbell-curl', 'Dumbbell Curl', 'dumbbell', ['biceps'], ['forearms']),
  e('hammer-curl', 'Hammer Curl', 'dumbbell', ['biceps', 'forearms']),
  e('preacher-curl', 'Preacher Curl', 'barbell', ['biceps']),
  e('incline-dumbbell-curl', 'Incline Dumbbell Curl', 'dumbbell', ['biceps']),
  e('cable-curl', 'Cable Curl', 'cable', ['biceps'], ['forearms']),
  e('triceps-pushdown', 'Triceps Pushdown', 'cable', ['triceps']),
  e('overhead-triceps-extension', 'Overhead Triceps Extension', 'dumbbell', ['triceps']),
  e('skull-crusher', 'Skull Crusher', 'barbell', ['triceps']),
  e(
    'close-grip-bench-press',
    'Close-Grip Bench Press',
    'barbell',
    ['triceps'],
    ['chest', 'front-delts'],
  ),
  e('triceps-dip', 'Triceps Dip', 'bodyweight', ['triceps'], ['chest', 'front-delts']),
  e('wrist-curl', 'Wrist Curl', 'dumbbell', ['forearms']),
  e('reverse-curl', 'Reverse Curl', 'barbell', ['forearms'], ['biceps']),

  // Legs
  e(
    'back-squat',
    'Back Squat',
    'barbell',
    ['quads', 'glutes'],
    ['hamstrings', 'adductors', 'lower-back', 'abs'],
  ),
  e('front-squat', 'Front Squat', 'barbell', ['quads'], ['glutes', 'adductors', 'abs']),
  e('leg-press', 'Leg Press', 'machine', ['quads'], ['glutes', 'adductors', 'hamstrings']),
  e('hack-squat', 'Hack Squat', 'machine', ['quads'], ['glutes']),
  e(
    'bulgarian-split-squat',
    'Bulgarian Split Squat',
    'dumbbell',
    ['quads', 'glutes'],
    ['hamstrings', 'adductors'],
  ),
  e('walking-lunge', 'Walking Lunge', 'dumbbell', ['quads', 'glutes'], ['hamstrings', 'adductors']),
  e('step-up', 'Step-Up', 'dumbbell', ['quads', 'glutes'], ['hamstrings']),
  e('leg-extension', 'Leg Extension', 'machine', ['quads']),
  e(
    'romanian-deadlift',
    'Romanian Deadlift',
    'barbell',
    ['hamstrings', 'glutes'],
    ['lower-back', 'forearms'],
  ),
  e('lying-leg-curl', 'Lying Leg Curl', 'machine', ['hamstrings'], ['calves']),
  e('seated-leg-curl', 'Seated Leg Curl', 'machine', ['hamstrings']),
  e('hip-thrust', 'Hip Thrust', 'barbell', ['glutes'], ['hamstrings', 'adductors']),
  e('hip-adduction', 'Hip Adduction Machine', 'machine', ['adductors']),
  e('standing-calf-raise', 'Standing Calf Raise', 'machine', ['calves']),
  e('seated-calf-raise', 'Seated Calf Raise', 'machine', ['calves']),

  // Core
  e('plank', 'Plank', 'bodyweight', ['abs'], ['obliques', 'lower-back']),
  e('crunch', 'Crunch', 'bodyweight', ['abs']),
  e('cable-crunch', 'Cable Crunch', 'cable', ['abs'], ['obliques']),
  e('hanging-leg-raise', 'Hanging Leg Raise', 'bodyweight', ['abs'], ['obliques', 'forearms']),
  e('russian-twist', 'Russian Twist', 'bodyweight', ['obliques'], ['abs']),
  e('side-plank', 'Side Plank', 'bodyweight', ['obliques'], ['abs']),
  e('ab-wheel-rollout', 'Ab Wheel Rollout', 'bodyweight', ['abs'], ['lats', 'lower-back']),
];

export function searchExercises(query: string): readonly LibraryExercise[] {
  const q = query.trim().toLowerCase();
  if (!q) return EXERCISE_LIBRARY;
  return EXERCISE_LIBRARY.filter((ex) => ex.name.toLowerCase().includes(q));
}

/** A category chip in the picker: one muscle group, or everything. */
export type ExerciseFilter = MuscleGroup | 'all';

/**
 * The category an exercise is listed under in the "All" view: the group of its
 * first primary muscle, so every exercise appears exactly once.
 */
export function exerciseCategory(exercise: LibraryExercise): MuscleGroup {
  return MUSCLES[exercise.primary[0]].group;
}

/** True when any primary muscle is in the group (Deadlift counts for both Back and Legs). */
export function exerciseTargetsGroup(exercise: LibraryExercise, group: MuscleGroup): boolean {
  return exercise.primary.some((id) => MUSCLES[id].group === group);
}

/** Library entries matching the search text, narrowed to one muscle group if chosen. */
export function browseExercises(
  query: string,
  filter: ExerciseFilter = 'all',
): readonly LibraryExercise[] {
  const found = searchExercises(query);
  return filter === 'all' ? found : found.filter((ex) => exerciseTargetsGroup(ex, filter));
}

export interface ExerciseSection {
  group: MuscleGroup;
  title: string;
  data: LibraryExercise[];
}

/** Splits a list into one section per category, in the order of the filter chips. */
export function sectionExercises(exercises: readonly LibraryExercise[]): ExerciseSection[] {
  return MUSCLE_GROUPS.map(({ id, label }) => ({
    group: id,
    title: label,
    data: exercises.filter((ex) => exerciseCategory(ex) === id),
  })).filter((section) => section.data.length > 0);
}

/**
 * True for an exercise that is lifted with added weight (barbell, dumbbell, machine, cable), so a
 * set with 0 kg is a mistake. Bodyweight exercises and custom ones are not known to need a
 * weight: plans keep only an exercise's name, so a custom exercise is never flagged.
 */
export function needsWeight(exerciseName: string): boolean {
  const name = exerciseName.trim().toLowerCase();
  const entry = EXERCISE_LIBRARY.find((x) => x.name.toLowerCase() === name);
  return entry !== undefined && entry.equipment !== 'bodyweight';
}
