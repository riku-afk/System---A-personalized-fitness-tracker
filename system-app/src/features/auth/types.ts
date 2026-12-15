import type { LifetimeTotals } from '@/features/gamification/totals';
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
  settings: {
    theme: ThemePreference;
    notifications: boolean;
    /** `HH:mm` */
    reminderTime: string;
  };
}

export type AuthStatus = 'loading' | 'signedOut' | 'needsProfile' | 'ready' | 'error';
