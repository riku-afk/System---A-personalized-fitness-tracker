import { differenceInYears } from 'date-fns';

/** Minimum age to use the app (see PLAN.md, privacy and compliance). */
export const MIN_AGE = 13;

/** Whole years between a birthday and `now`. */
export function ageFromBirthday(birthday: Date, now: Date = new Date()): number {
  return differenceInYears(now, birthday);
}
