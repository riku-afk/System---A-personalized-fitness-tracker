import { emptyWeekPlan } from '@/features/plan/anatomy';
import type { PlanDay, SplitDays } from '@/lib/schemas';

import {
  applyVote,
  backupContentFromPlan,
  canView,
  cloneDay,
  daysFromPlan,
  formatSummary,
  nextVote,
  planIsEmpty,
  planMatchesSplit,
  shouldHide,
  sortSplits,
  summarizeSplit,
  voteOf,
  weekFromSplitDays,
  type Split,
} from './logic';

const push: PlanDay = {
  title: 'Push',
  restDay: false,
  exercises: [
    {
      id: 'a',
      name: 'Bench Press',
      sets: 3,
      reps: 8,
      primaryMuscles: ['chest'],
      secondaryMuscles: ['triceps'],
      order: 0,
    },
    {
      id: 'b',
      name: 'Lateral Raise',
      sets: 3,
      reps: 15,
      primaryMuscles: ['side-delts'],
      secondaryMuscles: [],
      order: 1,
    },
  ],
};
const rest: PlanDay = { title: 'Rest', restDay: true, exercises: [] };

const split = (over: Partial<Split> = {}): Split => ({
  id: 's1',
  name: 'Split',
  description: '',
  visibility: 'public',
  hidden: false,
  authorUid: 'alice',
  authorUsername: 'alice_a',
  days: { mon: push },
  upvotes: 0,
  downvotes: 0,
  score: 0,
  reportCount: 0,
  createdAt: new Date(2026, 0, 1),
  ...over,
});

describe('plan <-> split conversion', () => {
  it('copies days with fresh exercise ids and keeps the order', () => {
    const copy = cloneDay(push);
    expect(copy.exercises.map((e) => e.name)).toEqual(['Bench Press', 'Lateral Raise']);
    expect(copy.exercises.map((e) => e.order)).toEqual([0, 1]);
    expect(copy.exercises.map((e) => e.id)).not.toContain('a');
    expect(push.exercises[0].id).toBe('a');
  });

  it('takes only planned days from the current plan', () => {
    const plan = { ...emptyWeekPlan(), mon: push, tue: rest };
    expect(Object.keys(daysFromPlan(plan))).toEqual(['mon', 'tue']);
  });

  it('turns split days into a full week with null for unplanned days', () => {
    const week = weekFromSplitDays({ mon: push, wed: push });
    expect(Object.keys(week)).toHaveLength(7);
    expect(week.mon?.title).toBe('Push');
    expect(week.tue).toBeNull();
    expect(week.mon?.exercises[0].id).not.toBe('a');
  });

  it('knows when a plan is empty', () => {
    expect(planIsEmpty(emptyWeekPlan())).toBe(true);
    expect(planIsEmpty({ ...emptyWeekPlan(), sun: rest })).toBe(false);
  });

  it('builds a backup with every day', () => {
    const backup = backupContentFromPlan({ ...emptyWeekPlan(), mon: push }, 'PPL');
    expect(backup.source).toBe('PPL');
    expect(Object.keys(backup.days)).toHaveLength(7);
    expect(backup.days.mon).toEqual(push);
    expect(backup.days.tue).toBeNull();
  });
});

describe('summarizeSplit', () => {
  it('counts training days and exercises, skipping rest days', () => {
    const days: SplitDays = { mon: push, tue: rest, thu: push };
    const summary = summarizeSplit(days);
    expect(summary.trainingDays).toBe(2);
    expect(summary.exercises).toBe(4);
  });

  it('lists the muscle groups in display order', () => {
    expect(summarizeSplit({ mon: push }).groups).toEqual(['chest', 'shoulders']);
  });

  it('formats singular and plural', () => {
    expect(formatSummary({ trainingDays: 1, exercises: 1 })).toBe('1 day · 1 exercise');
    expect(formatSummary({ trainingDays: 4, exercises: 24 })).toBe('4 days · 24 exercises');
  });
});

describe('voting', () => {
  it('toggles: the same arrow clears, the other arrow switches', () => {
    expect(nextVote(0, 1)).toBe(1);
    expect(nextVote(1, 1)).toBe(0);
    expect(nextVote(1, -1)).toBe(-1);
    expect(nextVote(-1, -1)).toBe(0);
    expect(nextVote(-1, 1)).toBe(1);
  });

  const base = { upvotes: 5, downvotes: 2, score: 3 };

  it.each([
    [0, 1, { upvotes: 6, downvotes: 2, score: 4 }],
    [0, -1, { upvotes: 5, downvotes: 3, score: 2 }],
    [1, 0, { upvotes: 4, downvotes: 2, score: 2 }],
    [-1, 0, { upvotes: 5, downvotes: 1, score: 4 }],
    [1, -1, { upvotes: 4, downvotes: 3, score: 1 }],
    [-1, 1, { upvotes: 6, downvotes: 1, score: 5 }],
    [1, 1, base],
  ] as const)('moves the counters from %i to %i', (from, to, expected) => {
    expect(applyVote(base, from, to)).toEqual(expected);
  });

  it('never lets a counter go below zero', () => {
    expect(applyVote({ upvotes: 0, downvotes: 0, score: 0 }, 1, 0)).toEqual({
      upvotes: 0,
      downvotes: 0,
      score: 0,
    });
  });

  it('reads a vote from the map, defaulting to none', () => {
    expect(voteOf({ a: 1, b: -1 }, 'a')).toBe(1);
    expect(voteOf({ a: 1 }, 'z')).toBe(0);
  });
});

describe('moderation', () => {
  it('hides at five reports', () => {
    expect(shouldHide(4)).toBe(false);
    expect(shouldHide(5)).toBe(true);
    expect(shouldHide(12)).toBe(true);
  });

  it('shows public, visible splits to everyone and the rest only to the author', () => {
    expect(canView(split(), 'bob')).toBe(true);
    expect(canView(split({ visibility: 'private' }), 'bob')).toBe(false);
    expect(canView(split({ hidden: true }), 'bob')).toBe(false);
    expect(canView(split({ visibility: 'private', hidden: true }), 'alice')).toBe(true);
    expect(canView(split(), undefined)).toBe(true);
  });
});

describe('sortSplits', () => {
  const a = split({ id: 'a', score: 5, createdAt: new Date(2026, 0, 1) });
  const b = split({ id: 'b', score: 9, createdAt: new Date(2026, 0, 2) });
  const c = split({ id: 'c', score: 5, createdAt: new Date(2026, 0, 3) });

  it('top: highest score first, newer first on ties', () => {
    expect(sortSplits([a, b, c], 'top').map((s) => s.id)).toEqual(['b', 'c', 'a']);
  });

  it('new: newest first', () => {
    expect(sortSplits([a, b, c], 'new').map((s) => s.id)).toEqual(['c', 'b', 'a']);
  });

  it('does not change the input and treats a pending server time as newest', () => {
    const input = [a, split({ id: 'p', createdAt: null })];
    expect(sortSplits(input, 'new').map((s) => s.id)).toEqual(['p', 'a']);
    expect(input.map((s) => s.id)).toEqual(['a', 'p']);
  });
});

describe('planMatchesSplit', () => {
  const days: SplitDays = { mon: push, wed: push, fri: rest };
  const applied = () => weekFromSplitDays(days) as ReturnType<typeof emptyWeekPlan>;

  it('is true right after the split was applied', () => {
    expect(planMatchesSplit(applied(), days)).toBe(true);
  });

  it('stays true when sets, reps and weights are tuned', () => {
    const plan = applied();
    plan.mon = {
      ...plan.mon!,
      exercises: plan.mon!.exercises.map((e) => ({ ...e, sets: 5, reps: 5, targetWeight: 80 })),
    };
    expect(planMatchesSplit(plan, days)).toBe(true);
  });

  it('is false when an exercise, a title or a day changes', () => {
    const swapped = applied();
    swapped.mon = {
      ...swapped.mon!,
      exercises: [{ ...swapped.mon!.exercises[0], name: 'Dips' }, swapped.mon!.exercises[1]],
    };
    expect(planMatchesSplit(swapped, days)).toBe(false);

    const renamed = applied();
    renamed.wed = { ...renamed.wed!, title: 'Chest' };
    expect(planMatchesSplit(renamed, days)).toBe(false);

    const extraDay = applied();
    extraDay.thu = push;
    expect(planMatchesSplit(extraDay, days)).toBe(false);

    const fewer = applied();
    fewer.mon = { ...fewer.mon!, exercises: fewer.mon!.exercises.slice(0, 1) };
    expect(planMatchesSplit(fewer, days)).toBe(false);
  });

  it('treats an unplanned day and a rest day as the same', () => {
    const plan = applied();
    plan.fri = null;
    expect(planMatchesSplit(plan, days)).toBe(true);
  });

  it('is never true for an empty plan', () => {
    expect(planMatchesSplit(emptyWeekPlan(), {})).toBe(false);
    expect(planMatchesSplit(emptyWeekPlan(), days)).toBe(false);
  });
});
