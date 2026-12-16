import { saveSession } from '@/features/sessions/api';
import type { UserProfile } from '@/features/auth/types';
import { useAuthStore } from '@/store/auth';
import { useSessionsStore } from '@/store/sessions';

import { useOutboxStore } from './outbox';
import { syncPendingWorkouts } from './syncWorkouts';
import { finishedWorkout } from './testUtils';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('@/lib/firebase', () => ({ auth: {}, db: {} }));
jest.mock('@/features/sessions/api', () => ({ saveSession: jest.fn() }));

const mockSave = jest.mocked(saveSession);

const profile = () =>
  ({
    uid: 'u1',
    xp: 0,
    level: 1,
    streak: { current: 0, best: 0, lastWorkoutDate: null },
    totals: { workouts: 0, sets: 0, volume: 0, seconds: 0 },
    achievements: {},
  }) as unknown as UserProfile;

const DAY = 86_400_000;
const T0 = new Date('2026-12-10T10:00:00').getTime();

function queue(startedAt: number, finishedAt = startedAt + 45 * 60_000, uid = 'u1') {
  const session = finishedWorkout(uid, startedAt);
  useOutboxStore.getState().enqueue({ id: session.id, uid, session, finishedAt });
  return session.id;
}

beforeEach(() => {
  jest.clearAllMocks();
  useOutboxStore.setState({ jobs: [] });
  useSessionsStore.getState().reset();
  useAuthStore.setState({ user: { uid: 'u1' } as never, profile: profile() });
  mockSave.mockImplementation(async (_uid, active, _reward, finishedAt) => ({
    id: active.id,
    title: 'Push',
    dayOfWeek: 'mon',
    startedAt: active.startedAt,
    endedAt: finishedAt ?? Date.now(),
    totalVolume: 0,
    totalSets: 1,
    xpEarned: 60,
    exercises: [],
  }));
});

describe('syncPendingWorkouts', () => {
  it('saves a queued workout, then takes it off the device and adds it to history', async () => {
    const id = queue(T0);
    const { synced, remaining } = await syncPendingWorkouts('u1');

    expect(synced.map((s) => s.job.id)).toEqual([id]);
    expect(remaining).toBe(0);
    expect(useOutboxStore.getState().jobs).toEqual([]);
    expect(useSessionsStore.getState().sessions.map((s) => s.id)).toEqual([id]);
    // Saved with the time the user finished, so the duration stays right.
    expect(mockSave.mock.calls[0][3]).toBe(T0 + 45 * 60_000);
  });

  it('keeps the workout queued, with a retry time, when the save fails', async () => {
    const id = queue(T0);
    mockSave.mockRejectedValue({ code: 'permission-denied' });
    const { synced, remaining } = await syncPendingWorkouts('u1');

    expect(synced).toEqual([]);
    expect(remaining).toBe(1);
    const [job] = useOutboxStore.getState().jobs;
    expect(job).toMatchObject({ id, attempts: 1, lastError: 'permission-denied' });
    expect(job.nextAttemptAt).toBeGreaterThan(Date.now());
  });

  it('stops at the first connection failure instead of trying every workout', async () => {
    queue(T0);
    queue(T0 + DAY);
    mockSave.mockRejectedValue({ code: 'timeout' });
    await syncPendingWorkouts('u1');
    expect(mockSave).toHaveBeenCalledTimes(1);
    expect(useOutboxStore.getState().jobs).toHaveLength(2);
  });

  it('carries on with the next workout after one that was refused', async () => {
    const first = queue(T0);
    const second = queue(T0 + DAY);
    mockSave.mockRejectedValueOnce({ code: 'permission-denied' });
    const { synced } = await syncPendingWorkouts('u1');
    expect(synced.map((s) => s.job.id)).toEqual([second]);
    expect(useOutboxStore.getState().jobs.map((j) => j.id)).toEqual([first]);
  });

  it('leaves workouts on hold after a failure until forced', async () => {
    queue(T0);
    mockSave.mockRejectedValueOnce({ code: 'unavailable' });
    await syncPendingWorkouts('u1');
    expect(mockSave).toHaveBeenCalledTimes(1);

    await syncPendingWorkouts('u1');
    expect(mockSave).toHaveBeenCalledTimes(1);

    const { synced } = await syncPendingWorkouts('u1', { force: true });
    expect(mockSave).toHaveBeenCalledTimes(2);
    expect(synced).toHaveLength(1);
  });

  it('oldest first, each workout building its XP on the one before', async () => {
    // Queued out of order on purpose: the order is the finish time.
    const second = queue(T0 + DAY);
    const first = queue(T0);
    const { synced } = await syncPendingWorkouts('u1');

    expect(synced.map((s) => s.job.id)).toEqual([first, second]);
    const [a, b] = synced.map((s) => s.reward);
    expect(a.xpBefore).toBe(0);
    expect(b.xpBefore).toBe(a.xpAfter);
    expect(useAuthStore.getState().profile?.xp).toBe(b.xpAfter);
    expect(useAuthStore.getState().profile?.totals.workouts).toBe(2);
  });

  it('works out the reward as of when the workout was finished', async () => {
    queue(T0);
    const { synced } = await syncPendingWorkouts('u1');
    expect(synced[0].reward.patch!.streak.lastWorkoutDate).toBe('2026-12-10');
  });

  it('waits for the profile instead of saving without XP', async () => {
    queue(T0);
    useAuthStore.setState({ profile: null });
    const { synced, remaining } = await syncPendingWorkouts('u1');
    expect(synced).toEqual([]);
    expect(remaining).toBe(1);
    expect(mockSave).not.toHaveBeenCalled();
    expect(useOutboxStore.getState().jobs[0].attempts).toBe(0);
  });

  it('keeps a workout it cannot read rather than dropping it', async () => {
    const id = queue(T0);
    useOutboxStore.setState((s) => ({
      jobs: s.jobs.map((j) => ({ ...j, session: { ...j.session, exercises: [] } })),
    }));
    const { remaining } = await syncPendingWorkouts('u1');
    expect(remaining).toBe(1);
    expect(useOutboxStore.getState().jobs[0]).toMatchObject({ id, lastError: 'invalid-workout' });
    expect(mockSave).not.toHaveBeenCalled();
  });

  it('only syncs the signed-in user’s workouts', async () => {
    queue(T0, undefined, 'someone-else');
    const { synced, remaining } = await syncPendingWorkouts('u1');
    expect(synced).toEqual([]);
    expect(remaining).toBe(0);
    expect(mockSave).not.toHaveBeenCalled();
    expect(useOutboxStore.getState().jobs).toHaveLength(1);
  });

  it('runs passes one at a time, so a workout is never saved twice at once', async () => {
    queue(T0);
    let release: () => void = () => undefined;
    mockSave.mockImplementationOnce(
      (_uid, active) =>
        new Promise((resolve) => {
          release = () =>
            resolve({
              id: active.id,
              title: 'Push',
              dayOfWeek: 'mon',
              startedAt: 0,
              endedAt: 1,
              totalVolume: 0,
              totalSets: 1,
              xpEarned: 0,
              exercises: [],
            });
        }),
    );
    const one = syncPendingWorkouts('u1');
    const two = syncPendingWorkouts('u1');
    await new Promise((resolve) => setTimeout(resolve, 0));
    release();
    await Promise.all([one, two]);
    expect(mockSave).toHaveBeenCalledTimes(1);
  });
});
