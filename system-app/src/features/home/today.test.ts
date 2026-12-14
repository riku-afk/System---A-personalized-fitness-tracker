import { emptyWeekPlan } from '@/features/plan/anatomy';
import type { ActiveSession, Session } from '@/features/sessions/logic';
import type { PlanDay } from '@/lib/schemas';

import { deriveToday } from './today';

const training: PlanDay = {
  title: 'Push',
  restDay: false,
  exercises: [
    {
      id: 'a',
      name: 'Bench',
      sets: 3,
      reps: 8,
      primaryMuscles: ['chest'],
      secondaryMuscles: [],
      order: 0,
    },
  ],
};
const base = {
  planLoaded: true,
  plan: emptyWeekPlan(),
  today: 'mon' as const,
  active: null,
  doneToday: undefined,
};
const active = { title: 'Push' } as ActiveSession;
const done = { id: 's1' } as Session;

describe('deriveToday', () => {
  it('shows the training day from the plan', () => {
    const state = deriveToday({ ...base, plan: { ...base.plan, mon: training } });
    expect(state).toEqual({ kind: 'training', day: training });
  });

  it('shows a rest day', () => {
    const rest: PlanDay = { title: 'Rest day', restDay: true, exercises: [] };
    expect(deriveToday({ ...base, plan: { ...base.plan, mon: rest } })).toEqual({
      kind: 'rest',
      title: 'Rest day',
    });
  });

  it('is unplanned for a missing day or a training day with no exercises', () => {
    expect(deriveToday(base)).toEqual({ kind: 'unplanned' });
    const empty: PlanDay = { title: 'Empty', restDay: false, exercises: [] };
    expect(deriveToday({ ...base, plan: { ...base.plan, mon: empty } })).toEqual({
      kind: 'unplanned',
    });
  });

  it('waits for the plan to load', () => {
    expect(deriveToday({ ...base, planLoaded: false })).toEqual({ kind: 'loading' });
  });

  it('a workout in progress beats everything, then one finished today', () => {
    const plan = { ...base.plan, mon: training };
    expect(deriveToday({ ...base, plan, active, doneToday: done })).toEqual({
      kind: 'active',
      title: 'Push',
    });
    expect(deriveToday({ ...base, plan, doneToday: done })).toEqual({
      kind: 'done',
      session: done,
    });
  });

  it('still reports in-progress or done work before the plan has loaded', () => {
    expect(deriveToday({ ...base, planLoaded: false, active }).kind).toBe('active');
    expect(deriveToday({ ...base, planLoaded: false, doneToday: done }).kind).toBe('done');
  });
});
