import type { PlanDay, PlanExercise } from '@/lib/schemas';

import {
  addExercise,
  addExercises,
  addSet,
  adjustRest,
  buildSessionContent,
  createFreeformSession,
  createSession,
  formatClock,
  firstOpenExercise,
  formatDuration,
  formatPreviousSet,
  formatSet,
  formatVolume,
  isExerciseDone,
  liveTotals,
  nextExerciseKey,
  nextUpLabel,
  previousSets,
  removeSet,
  restRemainingSeconds,
  sessionTotals,
  setCompleted,
  setSkipped,
  skipRest,
  toggleSetDone,
  updateSet,
  DEFAULT_REST_SECONDS,
  type ActiveSession,
} from './logic';

const NOW = 1_700_000_000_000;

const bench: PlanExercise = {
  id: 'bench',
  name: 'Bench Press',
  sets: 3,
  reps: 8,
  targetWeight: 60,
  primaryMuscles: ['chest'],
  secondaryMuscles: ['triceps'],
  order: 0,
};
const curl: PlanExercise = {
  id: 'curl',
  name: 'Curl',
  sets: 2,
  reps: 12,
  primaryMuscles: ['biceps'],
  secondaryMuscles: [],
  order: 1,
};
const pushDay: PlanDay = { title: 'Push', restDay: false, exercises: [bench, curl] };

const start = (): ActiveSession => createSession('uid1', 'mon', pushDay, NOW);
const keyOf = (s: ActiveSession, i: number) => s.exercises[i].key;

describe('createSession', () => {
  it('seeds every exercise with its planned sets, reps and weight', () => {
    const s = start();
    expect(s).toMatchObject({ uid: 'uid1', dayOfWeek: 'mon', title: 'Push', startedAt: NOW });
    expect(s.restEndsAt).toBeNull();
    expect(s.exercises.map((e) => e.name)).toEqual(['Bench Press', 'Curl']);
    expect(s.exercises[0].sets).toEqual([
      { reps: 8, weight: 60, done: false },
      { reps: 8, weight: 60, done: false },
      { reps: 8, weight: 60, done: false },
    ]);
    // Bodyweight / unweighted plan exercises start at 0 kg.
    expect(s.exercises[1].sets[0]).toEqual({ reps: 12, weight: 0, done: false });
  });

  it('gives each exercise its own key, even when the same exercise appears twice', () => {
    const s = addExercise(start(), bench);
    expect(new Set(s.exercises.map((e) => e.key)).size).toBe(3);
  });

  it('starts empty for a rest day, a missing day and a freeform workout', () => {
    const rest: PlanDay = { title: 'Rest', restDay: true, exercises: [] };
    expect(createSession('u', 'sun', rest, NOW).exercises).toEqual([]);
    expect(createSession('u', 'sun', null, NOW).title).toBe('Workout');
    expect(createFreeformSession('u', NOW).exercises).toEqual([]);
  });

  it('does not share set objects with the plan', () => {
    const s = start();
    expect(bench.sets).toBe(3);
    expect(s.exercises[0].primaryMuscles).not.toBe(bench.primaryMuscles);
  });
});

describe('editing sets', () => {
  it('updates one set without touching the others or mutating the input', () => {
    const s = start();
    const next = updateSet(s, keyOf(s, 0), 1, { weight: 65, reps: 6 });
    expect(next.exercises[0].sets[1]).toEqual({ reps: 6, weight: 65, done: false });
    expect(next.exercises[0].sets[0].weight).toBe(60);
    expect(s.exercises[0].sets[1].weight).toBe(60);
  });

  it('ticks a set done and starts the rest timer', () => {
    const s = toggleSetDone(start(), keyOf(start(), 0), 0, NOW);
    expect(s.exercises[0].sets[0].done).toBe(false); // different key: no match
    const real = start();
    const done = toggleSetDone(real, keyOf(real, 0), 0, NOW);
    expect(done.exercises[0].sets[0].done).toBe(true);
    expect(done.restEndsAt).toBe(NOW + DEFAULT_REST_SECONDS * 1000);
  });

  it('unticking a set leaves the running rest alone', () => {
    const real = start();
    const done = toggleSetDone(real, keyOf(real, 0), 0, NOW);
    const undone = toggleSetDone(done, keyOf(real, 0), 0, NOW + 5_000);
    expect(undone.exercises[0].sets[0].done).toBe(false);
    expect(undone.restEndsAt).toBe(done.restEndsAt);
  });

  it('ignores a toggle for an unknown set', () => {
    const s = start();
    expect(toggleSetDone(s, keyOf(s, 0), 99, NOW)).toBe(s);
  });

  it('adds a set that copies the previous one, up to 20', () => {
    let s = start();
    const key = keyOf(s, 0);
    s = updateSet(s, key, 2, { weight: 70, reps: 5 });
    s = addSet(s, key);
    expect(s.exercises[0].sets[3]).toEqual({ reps: 5, weight: 70, done: false });
    for (let i = 0; i < 30; i++) s = addSet(s, key);
    expect(s.exercises[0].sets).toHaveLength(20);
  });

  it('removes a set but always keeps one', () => {
    let s = start();
    const key = keyOf(s, 1); // 2 sets
    s = removeSet(s, key, 0);
    expect(s.exercises[1].sets).toHaveLength(1);
    s = removeSet(s, key, 0);
    expect(s.exercises[1].sets).toHaveLength(1);
  });

  it('skips and restores an exercise', () => {
    const s = start();
    const skipped = setSkipped(s, keyOf(s, 0), true);
    expect(skipped.exercises[0].skipped).toBe(true);
    expect(setSkipped(skipped, keyOf(s, 0), false).exercises[0].skipped).toBe(false);
  });

  it('completes and reopens an exercise without touching its sets', () => {
    let s = start();
    s = toggleSetDone(s, keyOf(s, 0), 0, NOW);
    const done = setCompleted(s, keyOf(s, 0), true);
    expect(done.exercises[0].completed).toBe(true);
    expect(done.exercises[0].sets).toEqual(s.exercises[0].sets);
    expect(setCompleted(done, keyOf(s, 0), false).exercises[0].completed).toBe(false);
    expect(done.exercises[1].completed).toBeUndefined();
  });

  it('still counts a completed exercise in the totals and the saved workout', () => {
    let s = start();
    s = toggleSetDone(s, keyOf(s, 0), 0, NOW);
    s = setCompleted(s, keyOf(s, 0), true);
    expect(liveTotals(s).totalSets).toBe(1);
    expect(buildSessionContent(s)?.exercises).toHaveLength(1);
  });

  it('does not complete a skipped exercise', () => {
    const s = start();
    const skipped = setSkipped(s, keyOf(s, 0), true);
    expect(setCompleted(skipped, keyOf(s, 0), true).exercises[0].completed).toBeUndefined();
  });

  describe('rest timer across exercises', () => {
    it('ends a running rest when an exercise is skipped or restored', () => {
      const base = start();
      let s = toggleSetDone(base, keyOf(base, 0), 0, NOW);
      expect(s.restEndsAt).not.toBeNull();
      s = setSkipped(s, keyOf(s, 1), true);
      expect(s.restEndsAt).toBeNull();
      s = toggleSetDone(s, keyOf(s, 0), 1, NOW);
      expect(setSkipped(s, keyOf(s, 1), false).restEndsAt).toBeNull();
    });

    it('replaces an old rest with a fresh one when an exercise is completed', () => {
      const base = start();
      let s = toggleSetDone(base, keyOf(base, 0), 0, NOW);
      const later = NOW + 40_000;
      s = toggleSetDone(s, keyOf(s, 1), 0, later - 1000);
      s = setCompleted(s, keyOf(s, 1), true, later);
      expect(s.restEndsAt).toBe(later + DEFAULT_REST_SECONDS * 1000);
    });

    it('drops the old rest when the completed exercise has no done sets', () => {
      const base = start();
      let s = toggleSetDone(base, keyOf(base, 0), 0, NOW);
      s = setCompleted(s, keyOf(s, 1), true, NOW + 5000);
      expect(s.restEndsAt).toBeNull();
    });

    it('drops the rest when an exercise is reopened or no time is given', () => {
      const base = start();
      let s = toggleSetDone(base, keyOf(base, 0), 0, NOW);
      expect(setCompleted(s, keyOf(s, 0), true).restEndsAt).toBeNull();
      s = setCompleted(s, keyOf(s, 0), true, NOW);
      expect(setCompleted(s, keyOf(s, 0), false, NOW).restEndsAt).toBeNull();
    });

    it('keeps the rest when a skipped exercise cannot be completed', () => {
      const base = start();
      let s = setSkipped(base, keyOf(base, 1), true);
      s = toggleSetDone(s, keyOf(s, 0), 0, NOW);
      expect(setCompleted(s, keyOf(s, 1), true, NOW).restEndsAt).toBe(s.restEndsAt);
    });
  });

  it('adds several exercises at once, in order', () => {
    const s = addExercises(createFreeformSession('u', NOW), [curl, bench]);
    expect(s.exercises.map((e) => e.name)).toEqual(['Curl', 'Bench Press']);
    expect(addExercises(s, [])).toEqual(s);
  });

  it('adds an exercise mid-workout', () => {
    const s = addExercise(createFreeformSession('u', NOW), curl);
    expect(s.exercises).toHaveLength(1);
    expect(s.exercises[0]).toMatchObject({ exerciseId: 'curl', skipped: false });
  });
});

describe('rest timer', () => {
  const resting = (): ActiveSession => {
    const s = start();
    return toggleSetDone(s, keyOf(s, 0), 0, NOW, 60);
  };

  it('counts down in whole seconds, rounding up, and never below 0', () => {
    const s = resting();
    expect(restRemainingSeconds(s, NOW)).toBe(60);
    expect(restRemainingSeconds(s, NOW + 500)).toBe(60);
    expect(restRemainingSeconds(s, NOW + 1_500)).toBe(59);
    expect(restRemainingSeconds(s, NOW + 61_000)).toBe(0);
    expect(restRemainingSeconds(start(), NOW)).toBe(0);
  });

  it('extends and shortens the remaining time', () => {
    const s = resting();
    expect(restRemainingSeconds(adjustRest(s, 15, NOW + 10_000), NOW + 10_000)).toBe(65);
    expect(restRemainingSeconds(adjustRest(s, -15, NOW + 10_000), NOW + 10_000)).toBe(35);
  });

  it('ends the rest when shortened past zero, and caps long rests at 15 minutes', () => {
    const s = resting();
    expect(adjustRest(s, -15, NOW + 50_000).restEndsAt).toBeNull();
    expect(restRemainingSeconds(adjustRest(s, 100_000, NOW), NOW)).toBe(900);
  });

  it('does nothing when not resting, and can be skipped', () => {
    const s = start();
    expect(adjustRest(s, 15, NOW)).toBe(s);
    expect(skipRest(resting()).restEndsAt).toBeNull();
  });
});

describe('totals and the saved summary', () => {
  const logged = (): ActiveSession => {
    let s = start();
    const bk = keyOf(s, 0);
    const ck = keyOf(s, 1);
    s = updateSet(s, bk, 0, { weight: 60, reps: 8 });
    s = updateSet(s, bk, 1, { weight: 65, reps: 6 });
    s = toggleSetDone(s, bk, 0, NOW);
    s = toggleSetDone(s, bk, 1, NOW);
    s = updateSet(s, ck, 0, { weight: 20, reps: 12 });
    s = toggleSetDone(s, ck, 0, NOW);
    return s;
  };

  it('sums reps x weight over done sets only', () => {
    // 60*8 + 65*6 + 20*12 = 480 + 390 + 240
    expect(liveTotals(logged())).toEqual({ totalSets: 3, totalVolume: 1110, exerciseCount: 2 });
  });

  it('does not count skipped exercises', () => {
    const s = logged();
    const skipped = setSkipped(s, keyOf(s, 0), true);
    expect(liveTotals(skipped)).toEqual({ totalSets: 1, totalVolume: 240, exerciseCount: 1 });
  });

  it('builds the document: skipped and untouched exercises are left out', () => {
    let s = logged();
    s = addExercise(s, { ...bench, id: 'extra', name: 'Extra' }); // nothing ticked
    const doc = buildSessionContent(setSkipped(s, keyOf(s, 1), true));
    expect(doc?.exercises.map((e) => e.name)).toEqual(['Bench Press']);
    expect(doc).toMatchObject({
      title: 'Push',
      dayOfWeek: 'mon',
      totalSets: 2,
      totalVolume: 870,
      xpEarned: 0,
    });
  });

  it('keeps unticked sets inside a counted exercise, marked not done', () => {
    const doc = buildSessionContent(logged());
    const benchSets = doc?.exercises[0].sets ?? [];
    expect(benchSets.map((x) => x.done)).toEqual([true, true, false]);
  });

  it('returns null when nothing was ticked', () => {
    expect(buildSessionContent(start())).toBeNull();
  });

  it('truncates an over-long title and falls back when it is blank', () => {
    const s = { ...logged(), title: 'x'.repeat(50) };
    expect(buildSessionContent(s)?.title).toHaveLength(30);
    expect(buildSessionContent({ ...logged(), title: '   ' })?.title).toBe('Workout');
  });

  it('computes totals for saved data too', () => {
    expect(
      sessionTotals([
        {
          sets: [
            { reps: 5, weight: 100, done: true },
            { reps: 5, weight: 100, done: false },
          ],
        },
        { sets: [{ reps: 10, weight: 0, done: true }] },
        { sets: [{ reps: 3, weight: 50, done: false }] },
      ]),
    ).toEqual({ totalSets: 2, totalVolume: 500, exerciseCount: 2 });
  });
});

describe('formatting', () => {
  it('formats a running clock', () => {
    expect(formatClock(0)).toBe('0:00');
    expect(formatClock(65)).toBe('1:05');
    expect(formatClock(3_725)).toBe('1:02:05');
    expect(formatClock(-5)).toBe('0:00');
    expect(formatClock(59.9)).toBe('0:59');
  });

  it('formats a summary duration', () => {
    expect(formatDuration(20)).toBe('0 min');
    expect(formatDuration(45 * 60)).toBe('45 min');
    expect(formatDuration(65 * 60)).toBe('1 h 05 min');
  });

  it('formats volume and sets', () => {
    expect(formatVolume(1234.6)).toBe('1,235 kg');
    expect(formatVolume(0)).toBe('0 kg');
    expect(formatSet({ weight: 60, reps: 8 })).toBe('60 kg × 8');
    expect(formatSet({ weight: 0, reps: 15 })).toBe('15 reps');
  });
});

describe('accordion helpers', () => {
  it('knows when an exercise is done: skipped, completed, or every set ticked', () => {
    let s = start();
    const [benchKey, curlKey] = [keyOf(s, 0), keyOf(s, 1)];
    expect(s.exercises.map(isExerciseDone)).toEqual([false, false]);

    s = setSkipped(s, benchKey, true);
    expect(isExerciseDone(s.exercises[0])).toBe(true);

    s = toggleSetDone(s, curlKey, 0, NOW);
    expect(isExerciseDone(s.exercises[1])).toBe(false);
    s = toggleSetDone(s, curlKey, 1, NOW);
    expect(isExerciseDone(s.exercises[1])).toBe(true);
    expect(firstOpenExercise(s.exercises)).toBe(-1);
  });

  it('moves on to the next unfinished exercise, wrapping to an earlier one', () => {
    let s = start();
    expect(nextExerciseKey(s.exercises, keyOf(s, 0))).toBe(keyOf(s, 1));
    s = setSkipped(s, keyOf(s, 1), true);
    // Nothing unfinished after the curl, so the bench press is the one left.
    expect(nextExerciseKey(s.exercises, keyOf(s, 1))).toBe(keyOf(s, 0));
    s = setSkipped(s, keyOf(s, 0), true);
    expect(nextExerciseKey(s.exercises, keyOf(s, 0))).toBeNull();
  });

  it('says what comes next while resting', () => {
    let s = start();
    const key = keyOf(s, 0);
    expect(nextUpLabel(s.exercises, key)).toBe('Next: set 1');
    s = toggleSetDone(s, key, 0, NOW);
    expect(nextUpLabel(s.exercises, key)).toBe('Next: set 2');
    s = toggleSetDone(toggleSetDone(s, key, 1, NOW), key, 2, NOW);
    expect(nextUpLabel(s.exercises, key)).toBe('Next exercise');
    s = setSkipped(s, keyOf(s, 1), true);
    expect(nextUpLabel(s.exercises, null)).toBe('All sets done');
  });

  it('finds the sets done the last time an exercise was saved', () => {
    const saved = (id: string, sets: { reps: number; weight: number; done: boolean }[]) => ({
      exercises: [{ exerciseId: id, name: id, primaryMuscles: [], secondaryMuscles: [], sets }],
    });
    const history = [
      saved('bench', [{ reps: 5, weight: 60, done: false }]),
      saved('bench', [
        { reps: 8, weight: 55, done: true },
        { reps: 6, weight: 55, done: false },
      ]),
      saved('bench', [{ reps: 10, weight: 40, done: true }]),
    ];
    // The newest workout had no done set, so the one before it is used.
    expect(previousSets(history, 'bench')).toEqual([{ reps: 8, weight: 55, done: true }]);
    expect(previousSets(history, 'squat')).toBeNull();
    expect(previousSets([], 'bench')).toBeNull();
  });

  it('formats a previous set, with BW for bodyweight work', () => {
    expect(formatPreviousSet({ reps: 8, weight: 52.5 })).toBe('52.5 × 8');
    expect(formatPreviousSet({ reps: 12, weight: 0 })).toBe('BW × 12');
  });
});
