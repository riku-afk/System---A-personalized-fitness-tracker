import { needsWeight, type LibraryExercise } from '@/features/plan/exerciseLibrary';
import { newId } from '@/lib/ids';
import { MUSCLES, type MuscleId } from '@/lib/muscles';
import type { PlanExercise } from '@/lib/schemas';

export const DEFAULT_SETS = 3;
export const DEFAULT_REPS = 10;

/** A plan exercise seeded from a library entry (3 x 10 by default). */
export function exerciseFromLibrary(entry: LibraryExercise): PlanExercise {
  return {
    id: newId(),
    name: entry.name,
    sets: DEFAULT_SETS,
    reps: DEFAULT_REPS,
    primaryMuscles: [...entry.primary],
    secondaryMuscles: [...entry.secondary],
    order: 0,
  };
}

/** Empty starting point for a custom exercise. Not valid until the user fills it in. */
export function blankExercise(): PlanExercise {
  return {
    id: newId(),
    name: '',
    sets: DEFAULT_SETS,
    reps: DEFAULT_REPS,
    primaryMuscles: [],
    secondaryMuscles: [],
    order: 0,
  };
}

/** "3 x 10 · 60 kg", or "3 x 10" for bodyweight work. */
export function formatPrescription(
  exercise: Pick<PlanExercise, 'sets' | 'reps' | 'targetWeight'>,
): string {
  const base = `${exercise.sets} × ${exercise.reps}`;
  return exercise.targetWeight ? `${base} · ${exercise.targetWeight} kg` : base;
}

export function formatMuscles(ids: readonly MuscleId[]): string {
  return ids.map((id) => MUSCLES[id].label).join(', ');
}

/** Moves one item, returning a new array. Out-of-range moves leave it unchanged. */
export function moveItem<T>(list: readonly T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= list.length || to >= list.length) {
    return [...list];
  }
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

/** `''` and whitespace mean "not entered". Commas are accepted as decimal separators. */
export function parseNumberInput(text: string): number | undefined {
  const trimmed = text.trim().replace(',', '.');
  if (trimmed === '') return undefined;
  return Number(trimmed);
}

/** Exercises in a plan day that are lifted with weight but have no kg set yet. */
export function exercisesMissingWeight(
  exercises: readonly Pick<PlanExercise, 'name' | 'targetWeight'>[],
): string[] {
  return exercises
    .filter((e) => !(e.targetWeight && e.targetWeight > 0) && needsWeight(e.name))
    .map((e) => e.name);
}
