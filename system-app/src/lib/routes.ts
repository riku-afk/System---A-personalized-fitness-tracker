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

/** The share card screen for one finished workout. */
export const shareHref = (id: string) => `/workouts/share?id=${encodeURIComponent(id)}` as Href;

/** Splits tab. Same index-route caveat as above. */
export const SPLITS_HREF = '/splits' as Href;
export const SPLIT_EDIT_HREF = '/splits/edit' as Href;

export const splitHref = (id: string) => `/splits/${id}` as Href;
export const splitEditDayHref = (day: string) => `/splits/edit-day?day=${day}` as Href;

/** Settings tab and the screens it opens. */
export const SETTINGS_HREF = '/settings' as Href;
export const SETTINGS_PROFILE_HREF = '/settings/profile' as Href;
export const SETTINGS_PASSWORD_HREF = '/settings/password' as Href;
export const SETTINGS_CONNECT_HREF = '/settings/connect' as Href;
export const TERMS_HREF = '/terms' as Href;

/** Pip's own screen, opened from the Home card. Not a tab. */
export const PIP_HREF = '/pip' as Href;
/** Where a user without a Pip picks its name. */
export const NAME_PIP_HREF = '/name-pip' as Href;

/** Progress tab. */
export const PROGRESS_HREF = '/progress' as Href;
