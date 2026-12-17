import { addDays, isSameDay, startOfDay } from 'date-fns';

import type { WeekPlan } from '@/features/plan/anatomy';
import type { Session } from '@/features/sessions/logic';
import { weekRange } from '@/features/sessions/stats';
import { DAY_KEYS, DAY_LABELS, type DayKey } from '@/lib/dates';

/**
 * How one day of this week looks in the Home week strip:
 * - done: a workout was logged that day
 * - today: a training day that is still to do
 * - next: a training day later this week
 * - missed: a training day that passed without a workout
 * - rest: a rest day or a day with nothing planned
 */
export type WeekDayStatus = 'done' | 'today' | 'next' | 'missed' | 'rest';

export interface WeekDay {
  key: DayKey;
  /** One letter for the strip: M T W T F S S. */
  letter: string;
  status: WeekDayStatus;
  /** First letter of the planned workout's title ("P" for Push), or '' when nothing is planned. */
  initial: string;
  isToday: boolean;
  /** For screen readers: "Monday, done". */
  label: string;
}

const STATUS_WORDS: Record<WeekDayStatus, string> = {
  done: 'done',
  today: 'today, still to do',
  next: 'planned',
  missed: 'missed',
  rest: 'rest',
};

/** The seven days of the current Monday-to-Sunday week, with what happened or is planned on each. */
export function weekDays(plan: WeekPlan, sessions: readonly Session[], now: Date): WeekDay[] {
  const { start } = weekRange(now);
  const today = startOfDay(now);

  return DAY_KEYS.map((key, i) => {
    const date = addDays(start, i);
    const day = plan[key];
    const planned = day !== null && !day.restDay && day.exercises.length > 0;
    const trained = sessions.some((s) => isSameDay(s.startedAt, date));
    const isToday = isSameDay(date, now);

    let status: WeekDayStatus;
    if (trained) status = 'done';
    else if (!planned) status = 'rest';
    else if (isToday) status = 'today';
    else if (date < today) status = 'missed';
    else status = 'next';

    return {
      key,
      letter: DAY_LABELS[key].long[0],
      status,
      initial: planned ? (day.title.trim()[0] ?? '').toUpperCase() : '',
      isToday,
      label: `${DAY_LABELS[key].long}, ${STATUS_WORDS[status]}`,
    };
  });
}
