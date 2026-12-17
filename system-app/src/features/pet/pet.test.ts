import { getItem, ITEMS } from './items';
import {
  applyItem,
  canUseItem,
  currentFullness,
  currentHappiness,
  moodOf,
  newPet,
  nextStage,
  petFromData,
  stageForLevel,
  validPetName,
  type Pet,
} from './pet';

const HOUR = 3_600_000;
const T0 = 1_800_000_000_000;

const pet = (over: Partial<Pet> = {}): Pet => ({ ...newPet('Pip', T0), ...over });

describe('newPet', () => {
  it('starts comfortable, with nothing used and the guide still to see', () => {
    expect(newPet('  Mochi ', T0)).toEqual({
      name: 'Mochi',
      fullness: 80,
      fullnessAt: T0,
      happiness: 80,
      happinessAt: T0,
      used: {},
      lastItem: null,
      guideSeen: false,
      hints: [],
      owned: [],
      equipped: { face: null, neck: null, head: null },
    });
  });
});

describe('validPetName', () => {
  it.each(['Pip', 'Mochi the 2nd', "O'Neil", 'a-b_c', 'Ñandú'])('accepts %s', (name) => {
    expect(validPetName(name)).toBe(true);
  });

  it.each(['', '   ', 'x'.repeat(17), 'Pip!', '<b>', 'a\nb'])('rejects %j', (name) => {
    expect(validPetName(name)).toBe(false);
  });
});

describe('needs over time', () => {
  it('lose fullness faster than happiness, by the hour', () => {
    expect(currentFullness(pet(), T0 + 18 * HOUR)).toBe(55);
    expect(currentHappiness(pet(), T0 + 24 * HOUR)).toBe(55);
  });

  it('never go below 0, or rise from a clock that went backwards', () => {
    expect(currentFullness(pet(), T0 + 1000 * HOUR)).toBe(0);
    expect(currentHappiness(pet(), T0 + 1000 * HOUR)).toBe(0);
    expect(currentFullness(pet(), T0 - 5 * HOUR)).toBe(80);
  });
});

describe('moodOf', () => {
  it('is happy while both needs are met', () => {
    expect(moodOf(pet({ fullness: 70, happiness: 90 }), T0)).toBe('happy');
  });

  it('is neutral between', () => {
    expect(moodOf(pet({ fullness: 50, happiness: 90 }), T0)).toBe('neutral');
    expect(moodOf(pet({ fullness: 90, happiness: 40 }), T0)).toBe('neutral');
  });

  it('is hungry below 35 fullness', () => {
    expect(moodOf(pet({ fullness: 34, happiness: 90 }), T0)).toBe('hungry');
    expect(moodOf(pet({ fullness: 35, happiness: 90 }), T0)).toBe('neutral');
  });

  it('is sad below 30 happiness, and sad wins over hungry', () => {
    expect(moodOf(pet({ fullness: 90, happiness: 29 }), T0)).toBe('sad');
    expect(moodOf(pet({ fullness: 10, happiness: 29 }), T0)).toBe('sad');
  });

  it('gets there on its own when Pip is left alone, and never dies', () => {
    const left = pet({ fullness: 100, happiness: 100 });
    expect(moodOf(left, T0 + 20 * HOUR)).toBe('happy');
    expect(moodOf(left, T0 + 60 * HOUR)).toBe('hungry');
    expect(moodOf(left, T0 + 80 * HOUR)).toBe('sad');
    expect(currentFullness(left, T0 + 10_000 * HOUR)).toBe(0);
  });
});

describe('stages', () => {
  it.each([
    [1, 'baby'],
    [4, 'baby'],
    [5, 'child'],
    [9, 'child'],
    [10, 'teen'],
    [19, 'teen'],
    [20, 'adult'],
    [99, 'adult'],
  ] as const)('level %i is %s', (level, stage) => {
    expect(stageForLevel(level)).toBe(stage);
  });

  it('knows what comes next', () => {
    expect(nextStage('baby')).toBe('child');
    expect(nextStage('teen')).toBe('adult');
    expect(nextStage('adult')).toBeNull();
  });
});

describe('canUseItem', () => {
  it('lets Pip eat when hungry and the coins are there', () => {
    expect(canUseItem(getItem('oats'), pet({ fullness: 40 }), 20, T0)).toEqual({ ok: true });
  });

  it('asks for the missing coins', () => {
    expect(canUseItem(getItem('oats'), pet({ fullness: 40 }), 12, T0)).toEqual({
      ok: false,
      code: 'coins',
      reason: 'Need 8 more coins',
    });
  });

  it('refuses food when Pip is full, and play when Pip is already happy', () => {
    expect(canUseItem(getItem('pear'), pet({ fullness: 95 }), 99, T0)).toMatchObject({
      ok: false,
      code: 'full',
    });
    expect(canUseItem(getItem('ball'), pet({ happiness: 95 }), 99, T0)).toMatchObject({
      ok: false,
      code: 'happy',
    });
  });

  it('makes play and grooming wait, and says for how long', () => {
    const played = pet({
      happiness: 40,
      used: { ball: T0 - 60 * 60_000, brush: T0 - 30 * 60_000 },
    });
    expect(canUseItem(getItem('ball'), played, 99, T0)).toEqual({
      ok: false,
      code: 'cooldown',
      reason: 'Ready in 3 h',
    });
    expect(canUseItem(getItem('brush'), played, 99, T0)).toEqual({
      ok: false,
      code: 'cooldown',
      reason: 'Ready in 2 h',
    });
    expect(canUseItem(getItem('ball'), played, 99, T0 + 3 * HOUR)).toEqual({ ok: true });
  });

  it('never makes food wait', () => {
    const fed = pet({ fullness: 30, used: { pear: T0 } });
    expect(canUseItem(getItem('pear'), fed, 10, T0)).toEqual({ ok: true });
  });
});

describe('applyItem', () => {
  it('tops fullness up from how hungry Pip is now, and notes what was used', () => {
    const next = applyItem(pet({ fullness: 80 }), getItem('oats'), T0 + 36 * HOUR);
    // 80 - 36 * 100/72 = 30, then +50.
    expect(next).toMatchObject({
      fullness: 80,
      fullnessAt: T0 + 36 * HOUR,
      lastItem: 'oats',
      used: { oats: T0 + 36 * HOUR },
    });
    expect(next.happiness).toBe(80);
    expect(next.happinessAt).toBe(T0);
  });

  it('does not go over 100', () => {
    expect(applyItem(pet({ fullness: 85 }), getItem('oats'), T0).fullness).toBe(100);
  });

  it('raises happiness for play and grooming only', () => {
    const next = applyItem(pet({ happiness: 40 }), getItem('ball'), T0);
    expect(next).toMatchObject({ happiness: 65, happinessAt: T0, fullness: 80, lastItem: 'ball' });
  });

  it('leaves the original Pip alone', () => {
    const before = pet();
    applyItem(before, getItem('pear'), T0);
    expect(before).toEqual(pet());
  });
});

describe('items', () => {
  it('have six, with unique ids and sensible numbers', () => {
    expect(ITEMS).toHaveLength(6);
    expect(new Set(ITEMS.map((i) => i.id)).size).toBe(6);
    for (const item of ITEMS) {
      expect(item.price).toBeGreaterThan(0);
      expect(item.fullness + item.happiness).toBeGreaterThan(0);
    }
  });

  it('give the best value in the biggest meal', () => {
    const value = (id: 'pear' | 'blueberries' | 'oats') => getItem(id).fullness / getItem(id).price;
    expect(value('oats')).toBeGreaterThan(value('blueberries'));
    expect(value('blueberries')).toBeGreaterThan(value('pear'));
  });
});

describe('petFromData', () => {
  it('reads a stored pet', () => {
    const stored = { ...newPet('Pip', T0), used: { pear: 5 }, lastItem: 'pear', hints: ['shop'] };
    expect(petFromData(stored)).toEqual(stored);
  });

  it.each([null, undefined, 'Pip', 5, [], {}, { name: '' }, { name: '  ' }, { name: 7 }])(
    'treats %j as no pet',
    (data) => {
      expect(petFromData(data)).toBeNull();
    },
  );

  it('fills what is missing and drops what it does not know', () => {
    expect(
      petFromData({
        name: ' Pip ',
        fullness: 500,
        happiness: 'lots',
        used: { pear: 1, rocket: 2, oats: 'x' },
        lastItem: 'rocket',
        hints: ['a', 3],
      }),
    ).toEqual({
      name: 'Pip',
      fullness: 100,
      fullnessAt: 0,
      happiness: 80,
      happinessAt: 0,
      used: { pear: 1 },
      lastItem: null,
      guideSeen: false,
      hints: ['a'],
      owned: [],
      equipped: { face: null, neck: null, head: null },
    });
  });

  it('drops unknown, duplicate, unowned and misplaced accessories', () => {
    expect(
      petFromData({
        name: 'Mochi',
        owned: ['scarf', 'fake', 'scarf', 'glasses'],
        equipped: { neck: 'scarf', face: 'scarf', head: 'crown' },
      }),
    ).toMatchObject({
      owned: ['scarf', 'glasses'],
      equipped: { face: null, neck: 'scarf', head: null },
    });
  });
  it('keeps names to 16 characters', () => {
    expect(petFromData({ name: 'x'.repeat(30) })?.name).toHaveLength(16);
  });
});
