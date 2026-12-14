import { levelProgress, xpToAdvance } from './levels';

describe('xpToAdvance', () => {
  it('follows 100 * n^1.5', () => {
    expect(xpToAdvance(1)).toBe(100);
    expect(xpToAdvance(2)).toBe(283);
    expect(xpToAdvance(4)).toBe(800);
    expect(xpToAdvance(10)).toBe(3162);
  });

  it('keeps growing with the level', () => {
    for (let n = 1; n < 50; n++) expect(xpToAdvance(n + 1)).toBeGreaterThan(xpToAdvance(n));
  });

  it('treats levels below 1 as level 1', () => {
    expect(xpToAdvance(0)).toBe(100);
    expect(xpToAdvance(-3)).toBe(100);
  });
});

describe('levelProgress', () => {
  it('starts at level 1 with an empty bar', () => {
    expect(levelProgress(0)).toEqual({ level: 1, xpIntoLevel: 0, xpForNext: 100, fraction: 0 });
  });

  it('fills the bar within a level', () => {
    expect(levelProgress(50)).toMatchObject({ level: 1, xpIntoLevel: 50, fraction: 0.5 });
    expect(levelProgress(99)).toMatchObject({ level: 1, xpIntoLevel: 99 });
  });

  it('levels up exactly at the threshold and carries the remainder', () => {
    expect(levelProgress(100)).toMatchObject({ level: 2, xpIntoLevel: 0, xpForNext: 283 });
    expect(levelProgress(150)).toMatchObject({ level: 2, xpIntoLevel: 50 });
    expect(levelProgress(100 + 283)).toMatchObject({ level: 3, xpIntoLevel: 0 });
  });

  it('never reports a fraction outside 0..1', () => {
    for (const xp of [0, 1, 99, 100, 382, 383, 5000, 123456]) {
      const { fraction } = levelProgress(xp);
      expect(fraction).toBeGreaterThanOrEqual(0);
      expect(fraction).toBeLessThan(1);
    }
  });

  it('is safe with bad input', () => {
    expect(levelProgress(-50).level).toBe(1);
    expect(levelProgress(NaN).level).toBe(1);
    expect(levelProgress(Infinity).level).toBe(1);
    expect(levelProgress(12.9)).toMatchObject({ level: 1, xpIntoLevel: 12 });
  });
});
