import {
  CLAIM_MAX,
  claimCoins,
  coinsForLevel,
  dailyClaim,
  dayNumber,
  levelUpCoins,
  weeklyClaim,
  WELCOME_COINS,
} from './coins';

describe('coinsForLevel', () => {
  it('grows by two a level and stops at 100', () => {
    expect(coinsForLevel(2)).toBe(14);
    expect(coinsForLevel(10)).toBe(30);
    expect(coinsForLevel(45)).toBe(100);
    expect(coinsForLevel(500)).toBe(100);
  });

  it('treats nonsense as level 1', () => {
    expect(coinsForLevel(0)).toBe(12);
    expect(coinsForLevel(-4)).toBe(12);
  });
});

describe('levelUpCoins', () => {
  it('pays nothing when the level did not change', () => {
    expect(levelUpCoins(3, 3)).toBe(0);
    expect(levelUpCoins(4, 2)).toBe(0);
  });

  it('pays for every level gained on the way', () => {
    expect(levelUpCoins(1, 2)).toBe(14);
    expect(levelUpCoins(1, 4)).toBe(14 + 16 + 18);
  });

  it('never pays more than 100 a level, which is what the rules allow', () => {
    expect(levelUpCoins(80, 83)).toBe(300);
  });
});

describe('claimCoins', () => {
  it('pays 15 for a daily quest and 25 for a weekly one', () => {
    expect(claimCoins('daily', 'neutral')).toBe(15);
    expect(claimCoins('weekly', null)).toBe(25);
  });

  it('adds a tenth when Pip is happy, never over the claim limit', () => {
    expect(claimCoins('daily', 'happy')).toBe(17);
    expect(claimCoins('weekly', 'happy')).toBe(28);
    expect(claimCoins('weekly', 'happy')).toBeLessThanOrEqual(CLAIM_MAX);
  });

  it('gives no bonus to a hungry or sad Pip', () => {
    expect(claimCoins('daily', 'hungry')).toBe(15);
    expect(claimCoins('daily', 'sad')).toBe(15);
  });
});

describe('claims', () => {
  // Wednesday 16 Dec 2026.
  const wed = new Date(2026, 11, 16, 22, 30);

  it('numbers days in the phone time zone', () => {
    expect(dayNumber(new Date(2026, 0, 5, 0, 1))).toBe(20260105);
    expect(dayNumber(new Date(2026, 11, 31, 23, 59))).toBe(20261231);
  });

  it('names a daily claim after the day', () => {
    expect(dailyClaim('finish-workout', wed)).toEqual({
      id: 'daily-20261216',
      kind: 'daily',
      quest: 'finish-workout',
      period: 20261216,
    });
  });

  it('names a weekly claim after the Monday of the week and the quest', () => {
    expect(weeklyClaim('volume', wed)).toEqual({
      id: 'weekly-20261214-volume',
      kind: 'weekly',
      quest: 'volume',
      period: 20261214,
    });
    expect(weeklyClaim('volume', new Date(2026, 11, 20, 9)).id).toBe('weekly-20261214-volume');
    expect(weeklyClaim('volume', new Date(2026, 11, 21, 9)).id).toBe('weekly-20261221-volume');
  });
});

it('gives a welcome gift big enough for a first meal', () => {
  expect(WELCOME_COINS).toBe(50);
});
