import { ageFromBirthday, dayKeyFromDate, DAY_KEYS, isDayKey } from './dates';

describe('dayKeyFromDate', () => {
  it('starts the week on Monday', () => {
    // 2026-12-14 is a Monday.
    expect(dayKeyFromDate(new Date(2026, 11, 14))).toBe('mon');
    expect(dayKeyFromDate(new Date(2026, 11, 15))).toBe('tue');
    expect(dayKeyFromDate(new Date(2026, 11, 19))).toBe('sat');
    expect(dayKeyFromDate(new Date(2026, 11, 20))).toBe('sun');
  });

  it('agrees with DAY_KEYS order for a whole week', () => {
    DAY_KEYS.forEach((key, i) => {
      expect(dayKeyFromDate(new Date(2026, 11, 14 + i))).toBe(key);
    });
  });
});

it('isDayKey validates', () => {
  expect(isDayKey('mon')).toBe(true);
  expect(isDayKey('monday')).toBe(false);
  expect(isDayKey(undefined)).toBe(false);
});

it('ageFromBirthday counts whole years', () => {
  const now = new Date(2026, 11, 14);
  expect(ageFromBirthday(new Date(2013, 11, 14), now)).toBe(13);
  expect(ageFromBirthday(new Date(2013, 11, 15), now)).toBe(12);
});
