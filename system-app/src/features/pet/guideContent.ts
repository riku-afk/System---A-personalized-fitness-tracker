import { effectText, ITEMS, type PetItem } from '@/features/pet/items';
import {
  FULL_FROM,
  HAPPY_FROM,
  HUNGRY_BELOW,
  SAD_BELOW,
  STAGE_FROM_LEVEL,
  STAGES,
  type Pet,
  type PetMood,
} from '@/features/pet/pet';

/** What the walkthrough shows next to the words. */
export type GuideArt = 'pip' | 'moods' | 'coin' | 'items' | 'stages';

export interface GuideCard {
  id: string;
  title: string;
  art: GuideArt;
  /** Short paragraphs. */
  body: string[];
}

/** The five cards of "How to look after Pip", in order. */
export function guideCards(name: string): GuideCard[] {
  return [
    {
      id: 'meet',
      title: `Meet ${name}`,
      art: 'pip',
      body: [
        `${name} is your training buddy. It grows as you level up, so every workout helps it along.`,
        `${name} can never die or run away. If you skip a few days it only gets hungry and sad, and one meal and a game cheer it up again.`,
      ],
    },
    {
      id: 'moods',
      title: `How ${name} feels`,
      art: 'moods',
      body: [
        `Two bars show how ${name} is doing. Fullness drops over about three days, happiness over about four.`,
        `Happy: both bars at ${HAPPY_FROM} or more. Hungry: fullness under ${HUNGRY_BELOW}. Sad: happiness under ${SAD_BELOW}.`,
        'A happy Pip adds a bonus to the coins you collect from quests.',
      ],
    },
    {
      id: 'coins',
      title: 'Coins',
      art: 'coin',
      body: [
        'Coins are only for Pip. You spend them on food, care and Wardrobe accessories and they never turn into XP.',
        'You earn them when you level up (more at higher levels) and by collecting quest rewards: tap Claim on a finished daily or weekly quest.',
        'Only the first workout of each day earns XP and coins. More workouts are saved, but they do not pay.',
      ],
    },
    {
      id: 'shop',
      title: 'The shop',
      art: 'items',
      body: [
        'Try accessories in the Wardrobe. Buy each one once, then equip or remove it for free. Some unlock as you level up.',
        'Food fills the fullness bar. Toys and grooming raise happiness.',
        `Pip will not eat when it is nearly full (${FULL_FROM} or more) or play when it is already happy, so you never waste coins.`,
        'Toys and grooming need a short wait before you can use the same one again. Tap an item to see exactly what it does.',
      ],
    },
    {
      id: 'grow',
      title: 'Growing up',
      art: 'stages',
      body: [
        `${name} grows with your level, not with coins: ${STAGES.map(
          (stage) => `${stage} from level ${STAGE_FROM_LEVEL[stage]}`,
        ).join(', ')}.`,
        'Keep training and you will see it change.',
      ],
    },
  ];
}

export function itemDetails(item: PetItem): { what: string; how: string; wait: string | null } {
  const how =
    item.kind === 'food'
      ? 'Pip eats it straight away. It is no use when Pip is already full.'
      : item.kind === 'play'
        ? 'Pip plays with it for a moment. It is no use when Pip is already happy.'
        : 'Pip enjoys a rub down. It is no use when Pip is already happy.';
  const minutes = item.cooldownMinutes;
  const wait =
    minutes === 0
      ? null
      : minutes >= 60
        ? `You can use it again after ${minutes / 60} hours.`
        : `You can use it again after ${minutes} minutes.`;
  return { what: `${item.blurb} ${effectText(item)}.`, how, wait };
}

/** The cheapest food and play item, for the hints. */
const CHEAPEST_FOOD = ITEMS.filter((i) => i.kind === 'food').sort((a, b) => a.price - b.price)[0];

export interface Hint {
  id: string;
  text: string;
}

/**
 * The one-time tip to show now, or null. Each tip is shown once (its id is kept in `pet.hints`)
 * and only after the walkthrough has been seen, so the two never pile up.
 */
export function nextHint(pet: Pet, mood: PetMood, coins: number): Hint | null {
  if (!pet.guideSeen) return null;
  const shown = new Set(pet.hints);
  const candidates: (Hint & { when: boolean })[] = [
    {
      id: 'hungry',
      when: mood === 'hungry',
      text: `${pet.name} is hungry. Give it some food from the shop: the ${CHEAPEST_FOOD.label.toLowerCase()} is the cheapest, the oat bowl fills the most.`,
    },
    {
      id: 'sad',
      when: mood === 'sad',
      text: `${pet.name} is sad. A game of ball or a rub down with the towel or brush cheers it up.`,
    },
    {
      id: 'earn',
      when: coins < CHEAPEST_FOOD.price,
      text: 'You are out of coins. Level up, or finish a daily or weekly quest and tap Claim, to earn more.',
    },
    {
      id: 'spend',
      when: coins >= CHEAPEST_FOOD.price,
      text: 'You have coins to spend. Pick an item in the shop below to see what it does.',
    },
  ];
  return candidates.find((c) => c.when && !shown.has(c.id)) ?? null;
}
