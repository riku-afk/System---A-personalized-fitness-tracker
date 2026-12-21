import { isExerciseDone } from '@/features/sessions/logic';

import { pushSession } from './fixtures';
import { applyLiveAction, completeNextSet, currentTarget, restView, workoutView } from './model';

describe('currentTarget', () => {
  it('is the first unticked set of the first unfinished exercise', () => {
    const session = pushSession();
    expect(currentTarget(session)).toMatchObject({ setIndex: 0 });
    expect(currentTarget(session)?.exercise.name).toBe('Bench Press');
  });

  it('is null once every set is done', () => {
    let session = pushSession();
    for (let i = 0; i < 3; i++) session = completeNextSet(session, 2000);
    expect(currentTarget(session)).toBeNull();
  });
});

describe('completeNextSet', () => {
  it('ticks the next set and starts the rest, like tapping it in the app', () => {
    const next = completeNextSet(pushSession(), 5000, 90);
    expect(next.exercises[0].sets[0].done).toBe(true);
    expect(next.exercises[0].sets[1].done).toBe(false);
    expect(next.restEndsAt).toBe(5000 + 90_000);
  });

  it('moves on to the next exercise after the last set of one', () => {
    let session = pushSession();
    session = completeNextSet(session, 2000);
    session = completeNextSet(session, 3000);
    expect(isExerciseDone(session.exercises[0])).toBe(true);
    expect(currentTarget(session)?.exercise.name).toBe('Overhead Press');
    expect(session.restEndsAt).not.toBeNull();
  });

  it('skips an exercise that was skipped or completed in the app', () => {
    const session = pushSession();
    const skipped = {
      ...session,
      exercises: session.exercises.map((e, i) => (i === 0 ? { ...e, skipped: true } : e)),
    };
    expect(currentTarget(skipped)?.exercise.name).toBe('Overhead Press');
  });

  it('leaves a finished workout alone', () => {
    let session = pushSession();
    for (let i = 0; i < 3; i++) session = completeNextSet(session, 2000);
    expect(completeNextSet(session, 9000)).toBe(session);
  });
});

describe('applyLiveAction', () => {
  it('"skip-rest" ends the rest', () => {
    const resting = completeNextSet(pushSession(), 2000);
    expect(applyLiveAction(resting, 'skip-rest', 2500).restEndsAt).toBeNull();
  });

  it('"complete-set" ticks the next set', () => {
    expect(applyLiveAction(pushSession(), 'complete-set', 2000).exercises[0].sets[0].done).toBe(
      true,
    );
  });
});

describe('workoutView', () => {
  it('names the exercise and the set to do next', () => {
    expect(workoutView(pushSession())).toEqual({
      title: 'Bench Press',
      body: 'Set 1 of 2 · 8 reps',
      startedAt: 1000,
      canComplete: true,
    });
  });

  it('shows the weight when the set has one', () => {
    const session = pushSession();
    session.exercises[0].sets[0].weight = 60;
    expect(workoutView(session).body).toBe('Set 1 of 2 · 60 kg × 8');
  });

  it('has nothing to complete once every set is done', () => {
    let session = pushSession();
    for (let i = 0; i < 3; i++) session = completeNextSet(session, 2000);
    expect(workoutView(session)).toMatchObject({ title: 'All sets done', canComplete: false });
  });
});

describe('restView', () => {
  it('counts down to the end of the rest and says what is next', () => {
    const resting = completeNextSet(pushSession(), 2000, 60);
    expect(restView(resting, 3000)).toEqual({
      title: 'Rest',
      body: 'Next: set 2 · Bench Press',
      endsAt: 62_000,
    });
  });

  it('is null when not resting or when the rest is over', () => {
    expect(restView(pushSession(), 3000)).toBeNull();
    const resting = completeNextSet(pushSession(), 2000, 60);
    expect(restView(resting, 62_000)).toBeNull();
  });
});
