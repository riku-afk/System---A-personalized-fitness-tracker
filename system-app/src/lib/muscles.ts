import type { Slug } from 'react-native-body-highlighter';

/**
 * The single list of muscle IDs. Everything else (exercises, plans, anatomy
 * highlighting) refers to muscles by these IDs, never by the anatomy
 * library's slugs. `slugs` maps an ID to the body-highlighter region it lights
 * up on each side of the body.
 *
 * The library has one `deltoids` region and one `upper-back` region, so the
 * three delt heads share `deltoids`, and lats and upper-back share `upper-back`.
 * They stay separate IDs so plans and the "untrained" list can tell them apart.
 */
export type MuscleGroup = 'chest' | 'shoulders' | 'arms' | 'core' | 'back' | 'legs';

export interface MuscleInfo {
  label: string;
  group: MuscleGroup;
  slugs: { front?: Slug; back?: Slug };
}

export const MUSCLES = {
  chest: { label: 'Chest', group: 'chest', slugs: { front: 'chest' } },
  'front-delts': { label: 'Front delts', group: 'shoulders', slugs: { front: 'deltoids' } },
  'side-delts': {
    label: 'Side delts',
    group: 'shoulders',
    slugs: { front: 'deltoids', back: 'deltoids' },
  },
  'rear-delts': { label: 'Rear delts', group: 'shoulders', slugs: { back: 'deltoids' } },
  traps: {
    label: 'Traps',
    group: 'shoulders',
    slugs: { front: 'trapezius', back: 'trapezius' },
  },
  biceps: { label: 'Biceps', group: 'arms', slugs: { front: 'biceps' } },
  triceps: { label: 'Triceps', group: 'arms', slugs: { front: 'triceps', back: 'triceps' } },
  forearms: { label: 'Forearms', group: 'arms', slugs: { front: 'forearm', back: 'forearm' } },
  abs: { label: 'Abs', group: 'core', slugs: { front: 'abs' } },
  obliques: { label: 'Obliques', group: 'core', slugs: { front: 'obliques' } },
  lats: { label: 'Lats', group: 'back', slugs: { back: 'upper-back' } },
  'upper-back': { label: 'Upper back', group: 'back', slugs: { back: 'upper-back' } },
  'lower-back': { label: 'Lower back', group: 'back', slugs: { back: 'lower-back' } },
  quads: { label: 'Quads', group: 'legs', slugs: { front: 'quadriceps' } },
  adductors: {
    label: 'Adductors',
    group: 'legs',
    slugs: { front: 'adductors', back: 'adductors' },
  },
  hamstrings: { label: 'Hamstrings', group: 'legs', slugs: { back: 'hamstring' } },
  glutes: { label: 'Glutes', group: 'legs', slugs: { back: 'gluteal' } },
  calves: { label: 'Calves', group: 'legs', slugs: { front: 'calves', back: 'calves' } },
} as const satisfies Record<string, MuscleInfo>;

export type MuscleId = keyof typeof MUSCLES;

export const MUSCLE_IDS = Object.keys(MUSCLES) as MuscleId[];

export const MUSCLE_GROUPS: { id: MuscleGroup; label: string }[] = [
  { id: 'chest', label: 'Chest' },
  { id: 'shoulders', label: 'Shoulders' },
  { id: 'arms', label: 'Arms' },
  { id: 'back', label: 'Back' },
  { id: 'core', label: 'Core' },
  { id: 'legs', label: 'Legs' },
];

export function isMuscleId(value: unknown): value is MuscleId {
  return typeof value === 'string' && Object.hasOwn(MUSCLES, value);
}

export function muscleLabel(id: MuscleId): string {
  return MUSCLES[id].label;
}

export function musclesInGroup(group: MuscleGroup): MuscleId[] {
  return MUSCLE_IDS.filter((id) => MUSCLES[id].group === group);
}

/** Body-highlighter region an ID lights up on one side of the body, if visible there. */
export function muscleSlug(id: MuscleId, side: 'front' | 'back'): Slug | undefined {
  const slugs: MuscleInfo['slugs'] = MUSCLES[id].slugs;
  return slugs[side];
}
