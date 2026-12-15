import { emptyWeekPlan } from '@/features/plan/anatomy';
import type { PlanDay } from '@/lib/schemas';

import {
  displayReminderTime,
  formatReminderTime,
  parseReminderTime,
  remindersForPlan,
  shiftReminderTime,
} from './reminders';

const training = (title: string): PlanDay => ({
  title,
  restDay: false,
  exercises: [
    {
      id: 'a',
      name: 'Squat',
      sets: 3,
      reps: 5,
      primaryMuscles: ['quads'],
      secondaryMuscles: [],
      order: 0,
    },
  ],
});
const rest: PlanDay = { title: 'Rest', restDay: true, exercises: [] };

describe('reminder time', () => {
  it('parses and formats HH:mm', () => {
    expect(parseReminderTime('06:30')).toEqual({ hour: 6, minute: 30 });
    expect(formatReminderTime({ hour: 6, minute: 5 })).toBe('06:05');
  });

  it.each(['', '6:30', '24:00', '12:60', 'noon', '12:5'])('falls back to 18:00 for "%s"', (bad) => {
    expect(parseReminderTime(bad)).toEqual({ hour: 18, minute: 0 });
  });

  it.each([
    ['00:00', '12:00 AM'],
    ['06:30', '6:30 AM'],
    ['12:00', '12:00 PM'],
    ['18:05', '6:05 PM'],
    ['23:59', '11:59 PM'],
  ])('shows %s as %s', (value, shown) => {
    expect(displayReminderTime(value)).toBe(shown);
  });

  it('shifts by minutes and wraps around midnight both ways', () => {
    expect(shiftReminderTime({ hour: 18, minute: 0 }, 15)).toEqual({ hour: 18, minute: 15 });
    expect(shiftReminderTime({ hour: 18, minute: 50 }, 15)).toEqual({ hour: 19, minute: 5 });
    expect(shiftReminderTime({ hour: 23, minute: 30 }, 60)).toEqual({ hour: 0, minute: 30 });
    expect(shiftReminderTime({ hour: 0, minute: 10 }, -15)).toEqual({ hour: 23, minute: 55 });
    expect(shiftReminderTime({ hour: 0, minute: 0 }, -60)).toEqual({ hour: 23, minute: 0 });
  });
});

describe('remindersForPlan', () => {
  it('schedules one reminder per training day, skipping rest and empty days', () => {
    const plan = { ...emptyWeekPlan(), mon: training('Push'), tue: rest, wed: training('Pull') };
    const reminders = remindersForPlan(plan, '07:15');
    expect(reminders.map((r) => r.day)).toEqual(['mon', 'wed']);
    expect(reminders[0]).toMatchObject({
      hour: 7,
      minute: 15,
      title: 'Time to train',
      body: 'Today: Push',
    });
  });

  it('uses Expo weekdays, where Sunday is 1 and Saturday is 7', () => {
    const plan = {
      ...emptyWeekPlan(),
      sun: training('Long run'),
      mon: training('A'),
      sat: training('B'),
    };
    const byDay = Object.fromEntries(
      remindersForPlan(plan, '18:00').map((r) => [r.day, r.weekday]),
    );
    expect(byDay).toEqual({ mon: 2, sat: 7, sun: 1 });
  });

  it('gives nothing for an empty plan', () => {
    expect(remindersForPlan(emptyWeekPlan(), '18:00')).toEqual([]);
  });
});
