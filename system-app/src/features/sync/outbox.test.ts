import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  OUTBOX_STORAGE_KEY,
  pendingFor,
  pendingSession,
  retryDelayMs,
  useOutboxStore,
  type PendingWorkout,
} from './outbox';
import { finishedWorkout } from './testUtils';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const job = (
  over: Partial<PendingWorkout> = {},
): Pick<PendingWorkout, 'id' | 'uid' | 'session' | 'finishedAt'> => {
  const session = finishedWorkout();
  return { id: session.id, uid: 'u1', session, finishedAt: 5_000, ...over };
};

beforeEach(async () => {
  await AsyncStorage.clear();
  useOutboxStore.setState({ jobs: [] });
});

describe('outbox store', () => {
  it('queues a workout with no failures yet, and ignores the same id twice', () => {
    const j = job();
    useOutboxStore.getState().enqueue(j);
    useOutboxStore.getState().enqueue(j);
    expect(useOutboxStore.getState().jobs).toEqual([
      { ...j, attempts: 0, lastError: null, nextAttemptAt: 0 },
    ]);
  });

  it('records failures without dropping the workout', () => {
    const j = job();
    useOutboxStore.getState().enqueue(j);
    useOutboxStore.getState().recordFailure(j.id, 'unavailable', 99);
    useOutboxStore.getState().recordFailure(j.id, 'timeout', 199);
    expect(useOutboxStore.getState().jobs[0]).toMatchObject({
      attempts: 2,
      lastError: 'timeout',
      nextAttemptAt: 199,
    });
  });

  it('removes one workout, or all of one account', () => {
    const a = job();
    const b = job({ ...job(), uid: 'u2' });
    useOutboxStore.getState().enqueue(a);
    useOutboxStore.getState().enqueue(b);
    useOutboxStore.getState().removeForUser('u2');
    expect(useOutboxStore.getState().jobs.map((j) => j.id)).toEqual([a.id]);
    useOutboxStore.getState().remove(a.id);
    expect(useOutboxStore.getState().jobs).toEqual([]);
  });

  it('writes the queue to storage so it survives the app closing', async () => {
    const j = job();
    useOutboxStore.getState().enqueue(j);
    await new Promise((resolve) => setTimeout(resolve, 0));
    const raw = await AsyncStorage.getItem(OUTBOX_STORAGE_KEY);
    expect(JSON.parse(raw as string).state.jobs[0]).toMatchObject({ id: j.id, uid: 'u1' });
  });

  it('reads a queue back after a restart', async () => {
    const j = job();
    useOutboxStore.getState().enqueue(j);
    await new Promise((resolve) => setTimeout(resolve, 0));
    const stored = await AsyncStorage.getItem(OUTBOX_STORAGE_KEY);
    // The app closes: memory is gone, storage is what is left.
    useOutboxStore.setState({ jobs: [] });
    await new Promise((resolve) => setTimeout(resolve, 0));
    await AsyncStorage.setItem(OUTBOX_STORAGE_KEY, stored as string);
    await useOutboxStore.persist.rehydrate();
    expect(useOutboxStore.getState().jobs.map((x) => x.id)).toEqual([j.id]);
  });
});

describe('helpers', () => {
  it('lists one user’s workouts oldest first', () => {
    useOutboxStore.getState().enqueue(job({ finishedAt: 300 }));
    useOutboxStore.getState().enqueue(job({ ...job(), id: 'other', uid: 'u2' }));
    const second = job({ finishedAt: 100 });
    useOutboxStore.getState().enqueue({ ...second, id: 'older' });
    const list = pendingFor(useOutboxStore.getState().jobs, 'u1');
    expect(list.map((j) => j.finishedAt)).toEqual([100, 300]);
    expect(pendingFor(useOutboxStore.getState().jobs, undefined)).toEqual([]);
  });

  it('shows a queued workout as a history entry that ended when it was finished', () => {
    useOutboxStore.getState().enqueue(job({ finishedAt: 7_000 }));
    const session = pendingSession(useOutboxStore.getState().jobs[0]);
    expect(session).toMatchObject({ title: 'Push', startedAt: 1_000, endedAt: 7_000, xpEarned: 0 });
  });

  it('backs retries off from 15 s up to 15 min', () => {
    expect([1, 2, 3, 4].map(retryDelayMs)).toEqual([15_000, 30_000, 60_000, 120_000]);
    expect(retryDelayMs(30)).toBe(15 * 60_000);
    expect(retryDelayMs(0)).toBe(15_000);
  });
});
