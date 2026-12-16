import { createSession, type ActiveSession } from '@/features/sessions/logic';
import type { PlanDay } from '@/lib/schemas';

import { useOutboxStore } from '@/features/sync/outbox';
import { finishedWorkout } from '@/features/sync/testUtils';

import { useClaimsStore } from './claims';
import { usePlanStore } from './plan';
import { clearActiveSessionFor, resetUserStores } from './reset';
import { useSessionStore } from './session';
import { useSessionsStore } from './sessions';
import { useSplitDraft } from './splitDraft';
import { useVotesStore } from './votes';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const day: PlanDay = {
  title: 'Push',
  restDay: false,
  exercises: [
    {
      id: 'a',
      name: 'Bench Press',
      sets: 1,
      reps: 5,
      primaryMuscles: ['chest'],
      secondaryMuscles: [],
      order: 0,
    },
  ],
};
const active = (uid: string): ActiveSession => createSession(uid, 'mon', day, 1_000);

describe('resetUserStores', () => {
  it('forgets the plan, history, votes and split draft', () => {
    usePlanStore.setState({ loaded: true });
    useSessionsStore.setState({ loaded: true });
    useClaimsStore.getState().setClaimed({ 'daily-1': 15 });
    useVotesStore.getState().setVote('s1', 1);
    useSplitDraft.getState().patch({ name: 'Mine' });

    resetUserStores();

    expect(usePlanStore.getState().loaded).toBe(false);
    expect(useSessionsStore.getState().loaded).toBe(false);
    expect(useClaimsStore.getState().claimed).toEqual({});
    expect(useClaimsStore.getState().loaded).toBe(false);
    expect(useVotesStore.getState().votes).toEqual({});
    expect(useSplitDraft.getState().name).toBe('');
  });

  it('keeps a workout in progress, so logging back in resumes it', () => {
    useSessionStore.setState({ session: active('u1') });
    resetUserStores();
    expect(useSessionStore.getState().session?.uid).toBe('u1');
  });
});

describe('clearActiveSessionFor', () => {
  it("clears the user's own unfinished workout", () => {
    useSessionStore.setState({ session: active('u1') });
    clearActiveSessionFor('u1');
    expect(useSessionStore.getState().session).toBeNull();
  });

  it("leaves another account's workout alone", () => {
    useSessionStore.setState({ session: active('other') });
    clearActiveSessionFor('u1');
    expect(useSessionStore.getState().session?.uid).toBe('other');
  });

  it('drops the deleted account’s unsynced workouts, and only theirs', () => {
    const mine = finishedWorkout('u1');
    const theirs = finishedWorkout('other');
    useOutboxStore.setState({ jobs: [] });
    useOutboxStore.getState().enqueue({ id: mine.id, uid: 'u1', session: mine, finishedAt: 5 });
    useOutboxStore
      .getState()
      .enqueue({ id: theirs.id, uid: 'other', session: theirs, finishedAt: 5 });
    clearActiveSessionFor('u1');
    expect(useOutboxStore.getState().jobs.map((j) => j.uid)).toEqual(['other']);
  });

  it('keeps unsynced workouts when logging out', () => {
    const mine = finishedWorkout('u1');
    useOutboxStore.setState({ jobs: [] });
    useOutboxStore.getState().enqueue({ id: mine.id, uid: 'u1', session: mine, finishedAt: 5 });
    resetUserStores();
    expect(useOutboxStore.getState().jobs).toHaveLength(1);
  });
});
