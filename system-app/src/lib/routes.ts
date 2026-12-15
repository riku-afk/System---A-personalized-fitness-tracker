import type { Href } from 'expo-router';

/**
 * Index routes of the Workouts stack.
 *
 * Expo Router's generated types only list these as `/workouts/index` and
 * `/workouts/history/index`, but those strings do not navigate at runtime
 * (`routes.test.tsx` proves it). The plain paths do, so they are cast here once.
 */
export const WORKOUTS_HREF = '/workouts' as Href;
export const HISTORY_HREF = '/workouts/history' as Href;

/** Splits tab. Same index-route caveat as above. */
export const SPLITS_HREF = '/splits' as Href;
export const SPLIT_EDIT_HREF = '/splits/edit' as Href;

export const splitHref = (id: string) => `/splits/${id}` as Href;
export const splitEditDayHref = (day: string) => `/splits/edit-day?day=${day}` as Href;
