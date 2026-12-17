import { weekDays } from '@/features/home/week';
import { emptyWeekPlan } from '@/features/plan/anatomy';
import type { Session } from '@/features/sessions/logic';
import type { PlanDay } from '@/lib/schemas';

const training = (title: string): PlanDay => ({
  title,
  restDay: false,
  exercises: [
    {
      id: 'a',
      name: 'Bench Press',
      sets: 3,
      reps: 8,
      primaryMuscles: ['chest'],
      secondaryMuscles: [],
      order: 0,
    },
  ],
});

const session = (startedAt: number): Session => ({
  id: `s${startedAt}`,
  title: 'Push',
  dayOfWeek: 'mon',
  startedAt,
  endedAt: startedAt + 3_000_000,
  totalVolume: 0,
  totalSets: 3,
  xpEarned: 0,
  exercises: [],
});

// Thursday 17 Dec 2026. The week runs Mon 14 to Sun 20.
const NOW = new Date(2026, 11, 17, 9, 30);

describe('weekDays', () => {
  const plan = {
    ...emptyWeekPlan(),
    mon: training('Push'),
    tue: training('Pull'),
    wed: training('Legs'),
    thu: training('Push'),
    fri: training('Pull'),
    sun: { title: 'Rest day', restDay: true, exercises: [] },
  };

  it('marks days done, missed, today, upcoming and rest', () => {
    const days = weekDays(plan, [session(new Date(2026, 11, 14, 18).getTime())], NOW);
    expect(days.map((d) => d.status)).toEqual([
      'done', // Mon: trained
      'missed', // Tue: planned, nothing logged
      'missed', // Wed
      'today', // Thu
      'next', // Fri
      'rest', // Sat: nothing planned
      'rest', // Sun: rest day
    ]);
    expect(days.map((d) => d.letter).join('')).toBe('MTWTFSS');
    expect(days[3].isToday).toBe(true);
    expect(days[3].initial).toBe('P');
    expect(days[5].initial).toBe('');
  });

  it('counts a workout on an unplanned day, and ignores last week', () => {
    const days = weekDays(
      plan,
      [
        session(new Date(2026, 11, 19, 10).getTime()),
        session(new Date(2026, 11, 10, 10).getTime()),
      ],
      NOW,
    );
    expect(days[5].status).toBe('done'); // Saturday, logged ahead
    expect(days[2].status).toBe('missed'); // last week's Wednesday session does not count
  });

  it('shows today as done once it is trained, and describes each day', () => {
    const days = weekDays(plan, [session(new Date(2026, 11, 17, 7).getTime())], NOW);
    expect(days[3].status).toBe('done');
    expect(days[3].label).toBe('Thursday, done');
    expect(days[4].label).toBe('Friday, planned');
  });

  it('is all rest for an empty plan', () => {
    const days = weekDays(emptyWeekPlan(), [], NOW);
    expect(days.every((d) => d.status === 'rest')).toBe(true);
  });
});
