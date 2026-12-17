export const SLOTS = ['face', 'neck', 'head'] as const;
export type Slot = (typeof SLOTS)[number];
export const COSMETICS = {
  glasses: {
    slot: 'face',
    label: 'Round glasses',
    blurb: 'Fine brass frames with clear lenses.',
    price: 40,
    minLevel: 1,
  },
  shades: {
    slot: 'face',
    label: 'Sunglasses',
    blurb: 'Tinted lenses for sunny training days.',
    price: 75,
    minLevel: 3,
  },
  goggles: {
    slot: 'face',
    label: 'Gym goggles',
    blurb: 'A sporty wraparound frame.',
    price: 140,
    minLevel: 8,
  },
  bandana: {
    slot: 'neck',
    label: 'Red bandana',
    blurb: 'A little red kerchief tied under the chin.',
    price: 45,
    minLevel: 1,
  },
  scarf: {
    slot: 'neck',
    label: 'Scarf',
    blurb: 'A striped knit with a trailing end.',
    price: 90,
    minLevel: 4,
  },
  chain: {
    slot: 'neck',
    label: 'Gold chain',
    blurb: 'Polished links with a plate pendant.',
    price: 200,
    minLevel: 12,
  },
  sweatband: {
    slot: 'head',
    label: 'Sweatband',
    blurb: 'A lime stripe for workout days.',
    price: 50,
    minLevel: 1,
  },
  beanie: {
    slot: 'head',
    label: 'Beanie',
    blurb: 'A ribbed cap tucked between the horns.',
    price: 110,
    minLevel: 5,
  },
  crown: {
    slot: 'head',
    label: 'Small crown',
    blurb: 'Three golden points and a ruby.',
    price: 250,
    minLevel: 15,
  },
} as const;
export type CosmeticId = keyof typeof COSMETICS;
export const cosmeticIds = Object.keys(COSMETICS) as CosmeticId[];
export type Outfit = Record<Slot, CosmeticId | null>;
export const EMPTY_OUTFIT: Outfit = { face: null, neck: null, head: null };
export function isCosmeticId(id: unknown): id is CosmeticId {
  return typeof id === 'string' && Object.hasOwn(COSMETICS, id);
}
export function buyBlock(id: CosmeticId, owned: CosmeticId[], level: number, coins: number) {
  const item = COSMETICS[id];
  if (owned.includes(id)) return 'Already owned';
  if (level < item.minLevel) return `Unlocks at level ${item.minLevel}`;
  if (coins < item.price) return `Need ${item.price - coins} more coins`;
  return null;
}
