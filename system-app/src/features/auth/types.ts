import type { LifetimeTotals } from '@/features/gamification/totals';
import type { Pet } from '@/features/pet/pet';
import type { Sex } from '@/lib/schemas';

export type ThemePreference = 'system' | 'light' | 'dark';

/** App-side view of `users/{uid}`. Dates are converted from Firestore Timestamps. */
export interface UserProfile {
  uid: string;
  username: string;
  email: string;
  sex: Sex;
  birthday: Date;
  profileComplete: boolean;
  xp: number;
  level: number;
  streak: {
    current: number;
    best: number;
    /** `yyyy-MM-dd` of the last finished workout, or null. */
    lastWorkoutDate: string | null;
  };
  /** Lifetime workout counters, from the day gamification arrived. */
  totals: LifetimeTotals;
  /** Badge id -> `yyyy-MM-dd` it was earned. */
  achievements: Record<string, string>;
  /** Coins for looking after Pip. */
  coins: number;
  /** `yyyymmdd` of the last day a workout earned XP and coins, 0 for never. */
  lastRewardDay: number;
  /** The user's own Pip. Null until it has hatched and been named. */
  pet: Pet | null;
  settings: {
    theme: ThemePreference;
    notifications: boolean;
    /** `HH:mm` */
    reminderTime: string;
    /** Rest between sets, in seconds, that ticking a set starts. */
    restSeconds: number;
  };
}

export type AuthStatus = 'loading' | 'signedOut' | 'needsProfile' | 'ready' | 'error';
