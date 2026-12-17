import {
  COSMETICS,
  EMPTY_OUTFIT,
  isCosmeticId,
  SLOTS,
  type Outfit,
  type CosmeticId,
} from './cosmetics';
import { isItemId, type ItemId, type PetItem } from '@/features/pet/items';

/**
 * Pip's state and the rules for looking after it. Everything is worked out from timestamps when
 * the app asks, so nothing has to run in the background, and a Pip that is left alone gets sad but
 * never dies or takes anything away from the user.
 */

export type PetStage = 'baby' | 'child' | 'teen' | 'adult';
export type PetMood = 'neutral' | 'happy' | 'hungry' | 'sad';

export const PET_NAME_MAX = 16;

const HOUR_MS = 3_600_000;
/** A full Pip is hungry after about a day and a half, and starving after three days. */
export const FULLNESS_LOST_PER_HOUR = 100 / 72;
/** A happy Pip gets sad after about three days. */
export const HAPPINESS_LOST_PER_HOUR = 100 / 96;

/** Below this Pip is hungry. */
export const HUNGRY_BELOW = 35;
/** Below this Pip is sad. */
export const SAD_BELOW = 30;
/** At or above both of these Pip is happy. */
export const HAPPY_FROM = 60;
/** From here Pip does not want more: "Pip is full". */
export const FULL_FROM = 90;

/** The level each stage begins at. Pip grows with the user's level, never by spending. */
export const STAGE_FROM_LEVEL: Record<PetStage, number> = {
  baby: 1,
  child: 5,
  teen: 10,
  adult: 20,
};
export const STAGES: readonly PetStage[] = ['baby', 'child', 'teen', 'adult'];

export interface Pet {
  name: string;
  /** Fullness (100 = not hungry at all) as it was at `fullnessAt`, whole points. */
  fullness: number;
  fullnessAt: number;
  happiness: number;
  happinessAt: number;
  /** When each item was last used, epoch ms. */
  used: Partial<Record<ItemId, number>>;
  /** The item that was used last. The rules read it to check the price paid. */
  lastItem: ItemId | null;
  /** The "How to look after Pip" walkthrough has been seen. */
  guideSeen: boolean;
  /** Ids of the one-time hints that were already shown. */
  hints: string[];
  owned: CosmeticId[];
  equipped: Outfit;
}

const clamp = (value: number) => Math.min(100, Math.max(0, value));

export function newPet(name: string, now: number): Pet {
  return {
    name: name.trim(),
    fullness: 80,
    fullnessAt: now,
    happiness: 80,
    happinessAt: now,
    used: {},
    lastItem: null,
    guideSeen: false,
    hints: [],
    owned: [],
    equipped: { ...EMPTY_OUTFIT },
  };
}

/** Names are 1 to 16 characters: letters, digits, spaces, apostrophes, hyphens and underscores. */
export function validPetName(name: string): boolean {
  const trimmed = name.trim();
  return (
    trimmed.length >= 1 && trimmed.length <= PET_NAME_MAX && /^[\p{L}\p{N} '_-]+$/u.test(trimmed)
  );
}

export function currentFullness(pet: Pet, now: number): number {
  const hours = Math.max(0, now - pet.fullnessAt) / HOUR_MS;
  return Math.round(clamp(pet.fullness - hours * FULLNESS_LOST_PER_HOUR));
}

export function currentHappiness(pet: Pet, now: number): number {
  const hours = Math.max(0, now - pet.happinessAt) / HOUR_MS;
  return Math.round(clamp(pet.happiness - hours * HAPPINESS_LOST_PER_HOUR));
}

/**
 * How Pip looks. Sad wins over hungry (a Pip with nothing to look forward to), hungry wins over
 * the rest, and Pip is only happy when both needs are comfortably met.
 */
export function moodOf(pet: Pet, now: number): PetMood {
  const fullness = currentFullness(pet, now);
  const happiness = currentHappiness(pet, now);
  if (happiness < SAD_BELOW) return 'sad';
  if (fullness < HUNGRY_BELOW) return 'hungry';
  if (fullness >= HAPPY_FROM && happiness >= HAPPY_FROM) return 'happy';
  return 'neutral';
}

export function stageForLevel(level: number): PetStage {
  let stage: PetStage = 'baby';
  for (const candidate of STAGES) {
    if (level >= STAGE_FROM_LEVEL[candidate]) stage = candidate;
  }
  return stage;
}

/** The stage after `stage`, or null for an adult. */
export function nextStage(stage: PetStage): PetStage | null {
  return STAGES[STAGES.indexOf(stage) + 1] ?? null;
}

export type UseBlock =
  | { ok: true }
  | {
      ok: false;
      code: 'coins' | 'full' | 'happy' | 'cooldown';
      /** Short and plain, shown on the disabled button. */
      reason: string;
    };

/** Whether `item` can be used now, and if not, why. Checked before the coins are spent. */
export function canUseItem(item: PetItem, pet: Pet, coins: number, now: number): UseBlock {
  if (item.kind === 'food' && currentFullness(pet, now) >= FULL_FROM) {
    return { ok: false, code: 'full', reason: 'Pip is full' };
  }
  if (item.kind !== 'food' && currentHappiness(pet, now) >= FULL_FROM) {
    return { ok: false, code: 'happy', reason: 'Pip is already happy' };
  }
  const last = pet.used[item.id];
  if (last !== undefined && item.cooldownMinutes > 0) {
    const readyIn = last + item.cooldownMinutes * 60_000 - now;
    if (readyIn > 0) {
      const minutes = Math.ceil(readyIn / 60_000);
      const wait = minutes >= 60 ? `${Math.ceil(minutes / 60)} h` : `${minutes} min`;
      return { ok: false, code: 'cooldown', reason: `Ready in ${wait}` };
    }
  }
  if (coins < item.price) {
    return { ok: false, code: 'coins', reason: `Need ${item.price - coins} more coins` };
  }
  return { ok: true };
}

/** Pip after using `item`: the needs it raises are brought up to date first, then topped up. */
export function applyItem(pet: Pet, item: PetItem, now: number): Pet {
  const next: Pet = { ...pet, used: { ...pet.used, [item.id]: now }, lastItem: item.id };
  if (item.fullness > 0) {
    next.fullness = Math.round(clamp(currentFullness(pet, now) + item.fullness));
    next.fullnessAt = now;
  }
  if (item.happiness > 0) {
    next.happiness = Math.round(clamp(currentHappiness(pet, now) + item.happiness));
    next.happinessAt = now;
  }
  return next;
}

/** Reads a stored pet. Anything that does not look like one is treated as "no pet yet". */
export function petFromData(data: unknown): Pet | null {
  if (typeof data !== 'object' || data === null) return null;
  const d = data as Record<string, unknown>;
  if (typeof d.name !== 'string' || d.name.trim() === '') return null;
  const num = (value: unknown, fallback: number) =>
    typeof value === 'number' && Number.isFinite(value) ? value : fallback;
  const used: Pet['used'] = {};
  if (typeof d.used === 'object' && d.used !== null) {
    for (const [key, value] of Object.entries(d.used)) {
      if (isItemId(key) && typeof value === 'number') used[key] = value;
    }
  }
  const owned = Array.isArray(d.owned) ? [...new Set(d.owned.filter(isCosmeticId))] : [];
  const equipped = { ...EMPTY_OUTFIT };
  if (d.equipped && typeof d.equipped === 'object') {
    for (const slot of SLOTS) {
      const id = (d.equipped as Record<string, unknown>)[slot];
      if (isCosmeticId(id) && COSMETICS[id].slot === slot && owned.includes(id))
        equipped[slot] = id;
    }
  }
  const lastItem = isItemId(d.lastItem) ? d.lastItem : null;
  return {
    name: d.name.trim().slice(0, PET_NAME_MAX),
    fullness: Math.round(clamp(num(d.fullness, 80))),
    fullnessAt: num(d.fullnessAt, 0),
    happiness: Math.round(clamp(num(d.happiness, 80))),
    happinessAt: num(d.happinessAt, 0),
    used,
    lastItem,
    owned,
    equipped,
    guideSeen: d.guideSeen === true,
    hints: Array.isArray(d.hints) ? d.hints.filter((h): h is string => typeof h === 'string') : [],
  };
}
