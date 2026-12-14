import { differenceInYears } from 'date-fns';

/** Minimum age to use the app (see PLAN.md, privacy and compliance). */
export const MIN_AGE = 13;

/** Whole years between a birthday and `now`. */
export function ageFromBirthday(birthday: Date, now: Date = new Date()): number {
  return differenceInYears(now, birthday);
}

/** Plan days, Monday first (the order of the week strip and `users/{uid}/plan/{day}`). */
export const DAY_KEYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;
export type DayKey = (typeof DAY_KEYS)[number];

export const DAY_LABELS: Record<DayKey, { short: string; long: string }> = {
  mon: { short: 'Mon', long: 'Monday' },
  tue: { short: 'Tue', long: 'Tuesday' },
  wed: { short: 'Wed', long: 'Wednesday' },
  thu: { short: 'Thu', long: 'Thursday' },
  fri: { short: 'Fri', long: 'Friday' },
  sat: { short: 'Sat', long: 'Saturday' },
  sun: { short: 'Sun', long: 'Sunday' },
};

export function isDayKey(value: unknown): value is DayKey {
  return typeof value === 'string' && (DAY_KEYS as readonly string[]).includes(value);
}

/** Plan day for a date. `Date#getDay()` is 0 for Sunday, the plan week starts on Monday. */
export function dayKeyFromDate(date: Date): DayKey {
  return DAY_KEYS[(date.getDay() + 6) % 7];
}
