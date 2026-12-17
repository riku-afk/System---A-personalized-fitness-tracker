import type { UserProfile, ThemePreference } from '@/features/auth/types';
import { petFromData } from '@/features/pet/pet';
import { DEFAULT_REST_SECONDS, restSecondsSchema, sexSchema } from '@/lib/schemas';

interface TimestampLike {
  toDate: () => Date;
}

function isTimestampLike(value: unknown): value is TimestampLike {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as TimestampLike).toDate === 'function'
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

const THEMES: ThemePreference[] = ['system', 'light', 'dark'];

function count(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : 0;
}

/** Badge ids mapped to the day they were earned. Anything malformed is dropped. */
function parseAchievements(value: unknown): Record<string, string> {
  if (!isRecord(value)) return {};
  return Object.fromEntries(
    Object.entries(value).filter(
      (entry): entry is [string, string] => typeof entry[1] === 'string',
    ),
  );
}

/**
 * Maps raw Firestore data to a `UserProfile`. Returns null when the document
 * is missing the fields a complete profile needs, so the auth gate sends the
 * user to profile setup instead of crashing on bad data.
 */
export function profileFromData(uid: string, data: unknown): UserProfile | null {
  if (!isRecord(data)) return null;

  const sex = sexSchema.safeParse(data.sex);
  if (
    typeof data.username !== 'string' ||
    typeof data.email !== 'string' ||
    !sex.success ||
    !isTimestampLike(data.birthday)
  ) {
    return null;
  }

  const streak = isRecord(data.streak) ? data.streak : {};
  const settings = isRecord(data.settings) ? data.settings : {};
  const totals = isRecord(data.totals) ? data.totals : {};
  const theme = THEMES.find((t) => t === settings.theme) ?? 'system';

  return {
    uid,
    username: data.username,
    email: data.email,
    sex: sex.data,
    birthday: data.birthday.toDate(),
    profileComplete: data.profileComplete === true,
    xp: typeof data.xp === 'number' ? data.xp : 0,
    level: typeof data.level === 'number' ? data.level : 1,
    streak: {
      current: typeof streak.current === 'number' ? streak.current : 0,
      best: typeof streak.best === 'number' ? streak.best : 0,
      lastWorkoutDate: typeof streak.lastWorkoutDate === 'string' ? streak.lastWorkoutDate : null,
    },
    totals: {
      workouts: count(totals.workouts),
      sets: count(totals.sets),
      volume: count(totals.volume),
      seconds: count(totals.seconds),
    },
    achievements: parseAchievements(data.achievements),
    coins: count(data.coins),
    lastRewardDay: count(data.lastRewardDay),
    pet: petFromData(data.pet),
    settings: {
      theme,
      notifications: settings.notifications === true,
      reminderTime: typeof settings.reminderTime === 'string' ? settings.reminderTime : '18:00',
      restSeconds: restSecondsSchema.safeParse(settings.restSeconds).success
        ? (settings.restSeconds as number)
        : DEFAULT_REST_SECONDS,
    },
  };
}
