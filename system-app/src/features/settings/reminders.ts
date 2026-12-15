import type { WeekPlan } from '@/features/plan/anatomy';
import { DAY_KEYS, type DayKey } from '@/lib/dates';

/** Pure helpers for the daily workout reminder. Scheduling itself is in notifications.ts. */

export interface ReminderTime {
  hour: number;
  minute: number;
}

export const DEFAULT_REMINDER_TIME = '18:00';

/** `"06:30"` -> `{hour: 6, minute: 30}`. Falls back to 18:00 for anything invalid. */
export function parseReminderTime(value: string): ReminderTime {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value);
  if (!match) return { hour: 18, minute: 0 };
  return { hour: Number(match[1]), minute: Number(match[2]) };
}

export function formatReminderTime({ hour, minute }: ReminderTime): string {
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

/** "6:30 PM", for showing the stored 24-hour time. */
export function displayReminderTime(value: string): string {
  const { hour, minute } = parseReminderTime(value);
  const suffix = hour >= 12 ? 'PM' : 'AM';
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${h12}:${String(minute).padStart(2, '0')} ${suffix}`;
}

/** Moves a time by `minutes`, wrapping around midnight. */
export function shiftReminderTime(time: ReminderTime, minutes: number): ReminderTime {
  const total = (((time.hour * 60 + time.minute + minutes) % 1440) + 1440) % 1440;
  return { hour: Math.floor(total / 60), minute: total % 60 };
}

/** Expo weekdays count from 1 = Sunday. */
const EXPO_WEEKDAY: Record<DayKey, number> = {
  sun: 1,
  mon: 2,
  tue: 3,
  wed: 4,
  thu: 5,
  fri: 6,
  sat: 7,
};

export interface Reminder {
  day: DayKey;
  /** 1 = Sunday ... 7 = Saturday. */
  weekday: number;
  hour: number;
  minute: number;
  title: string;
  body: string;
}

/** One weekly reminder per planned training day. Rest days and empty days get none. */
export function remindersForPlan(plan: WeekPlan, time: string): Reminder[] {
  const { hour, minute } = parseReminderTime(time);
  const reminders: Reminder[] = [];
  for (const day of DAY_KEYS) {
    const planned = plan[day];
    if (!planned || planned.restDay) continue;
    reminders.push({
      day,
      weekday: EXPO_WEEKDAY[day],
      hour,
      minute,
      title: 'Time to train',
      body: `Today: ${planned.title}`,
    });
  }
  return reminders;
}
