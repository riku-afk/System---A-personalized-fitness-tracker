/**
 * What Pip can be given. The numbers are tuned here and nowhere else, except that
 * `firestore.rules` repeats the prices and the most each item may give (it has no way to import
 * this file), so change both together.
 */

export type ItemId = 'pear' | 'blueberries' | 'oats' | 'ball' | 'brush' | 'towel';
export type ItemKind = 'food' | 'play' | 'care';

export interface PetItem {
  id: ItemId;
  kind: ItemKind;
  label: string;
  /** What the shop says it is for. */
  blurb: string;
  /** In coins. */
  price: number;
  /** Points of fullness it gives (food only). */
  fullness: number;
  /** Points of happiness it gives (play and care). */
  happiness: number;
  /** How long before the same item can be used again, in minutes. 0 means no wait. */
  cooldownMinutes: number;
}

export const ITEMS: readonly PetItem[] = [
  {
    id: 'pear',
    kind: 'food',
    label: 'Pear',
    blurb: 'A light snack.',
    price: 10,
    fullness: 20,
    happiness: 0,
    cooldownMinutes: 0,
  },
  {
    id: 'blueberries',
    kind: 'food',
    label: 'Blueberries',
    blurb: 'A proper snack.',
    price: 14,
    fullness: 30,
    happiness: 0,
    cooldownMinutes: 0,
  },
  {
    id: 'oats',
    kind: 'food',
    label: 'Oat bowl',
    blurb: 'A full meal. The best value for a hungry Pip.',
    price: 20,
    fullness: 50,
    happiness: 0,
    cooldownMinutes: 0,
  },
  {
    id: 'ball',
    kind: 'play',
    label: 'Play ball',
    blurb: 'A game of catch.',
    price: 10,
    fullness: 0,
    happiness: 25,
    cooldownMinutes: 240,
  },
  {
    id: 'brush',
    kind: 'care',
    label: 'Shell brush',
    blurb: 'Polishes the plate shell.',
    price: 6,
    fullness: 0,
    happiness: 15,
    cooldownMinutes: 120,
  },
  {
    id: 'towel',
    kind: 'care',
    label: 'Gym towel',
    blurb: 'A rub down after training.',
    price: 6,
    fullness: 0,
    happiness: 15,
    cooldownMinutes: 120,
  },
];

export const ITEM_IDS: readonly ItemId[] = ITEMS.map((item) => item.id);

export function isItemId(value: unknown): value is ItemId {
  return typeof value === 'string' && (ITEM_IDS as readonly string[]).includes(value);
}

export function getItem(id: ItemId): PetItem {
  const item = ITEMS.find((candidate) => candidate.id === id);
  if (!item) throw new Error(`Unknown item ${id}`);
  return item;
}

export const KIND_LABEL: Record<ItemKind, string> = {
  food: 'Food',
  play: 'Play',
  care: 'Grooming',
};

/** One line on what an item does, for the shop and the guide: "Fills 50 hunger". */
export function effectText(item: PetItem): string {
  if (item.kind === 'food') return `Fills ${item.fullness} of Pip's hunger`;
  return `Adds ${item.happiness} happiness`;
}
