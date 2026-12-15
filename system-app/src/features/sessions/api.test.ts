import { deleteDoc, setDoc } from 'firebase/firestore';

import { createSession, toggleSetDone, type ActiveSession } from '@/features/sessions/logic';
import type { PlanDay } from '@/lib/schemas';

import { SessionSaveError, deleteSession, parseSession, saveSession } from './api';

jest.mock('@/lib/firebase', () => ({ db: { name: 'db' } }));
jest.mock('firebase/firestore', () => {
  class Timestamp {
    millis: number;
    constructor(millis: number) {
      this.millis = millis;
    }
    static fromMillis(millis: number) {
      return new Timestamp(millis);
    }
    toMillis() {
      return this.millis;
    }
  }
  return {
    Timestamp,
    collection: jest.fn(),
    deleteDoc: jest.fn(),
    doc: jest.fn((_db: unknown, ...path: string[]) => ({ path: path.join('/') })),
    limit: jest.fn(),
    onSnapshot: jest.fn(),
    orderBy: jest.fn(),
    query: jest.fn(),
    serverTimestamp: jest.fn(() => 'SERVER_TS'),
    setDoc: jest.fn(),
    getDoc: jest.fn(),
    writeBatch: jest.fn(),
  };
});

const mockSetDoc = jest.mocked(setDoc);
const mockDeleteDoc = jest.mocked(deleteDoc);

const day: PlanDay = {
  title: 'Push',
  restDay: false,
  exercises: [
    {
      id: 'bench',
      name: 'Bench Press',
      sets: 2,
      reps: 8,
      targetWeight: 50,
      primaryMuscles: ['chest'],
      secondaryMuscles: ['triceps'],
      order: 0,
    },
  ],
};

const withOneSetDone = (): ActiveSession => {
  const s = createSession('u1', 'mon', day, 1_000_000);
  return toggleSetDone(s, s.exercises[0].key, 0, 1_000_000);
};

beforeEach(() => jest.clearAllMocks());

describe('saveSession', () => {
  it('stamps a workout finished moments ago with the server clock', async () => {
    mockSetDoc.mockResolvedValue(undefined);
    const saved = await saveSession('u1', withOneSetDone(), undefined, Date.now() - 5_000);
    const [, data] = mockSetDoc.mock.calls[0] as unknown as [unknown, Record<string, unknown>];
    expect(data.endedAt).toBe('SERVER_TS');
    expect(Math.abs(saved.endedAt - Date.now())).toBeLessThan(1_000);
  });

  it('keeps the real end time of a workout that is synced much later', async () => {
    mockSetDoc.mockResolvedValue(undefined);
    const finishedAt = Date.now() - 3 * 3_600_000;
    const active = { ...withOneSetDone(), startedAt: finishedAt - 45 * 60_000 };
    const saved = await saveSession('u1', active, undefined, finishedAt);
    const [, data] = mockSetDoc.mock.calls[0] as unknown as [
      unknown,
      { endedAt: { toMillis: () => number } },
    ];
    expect(data.endedAt.toMillis()).toBe(finishedAt);
    expect(saved.endedAt).toBe(finishedAt);
    expect(saved.endedAt - saved.startedAt).toBe(45 * 60_000);
  });

  it('never ends a late workout before it started', async () => {
    mockSetDoc.mockResolvedValue(undefined);
    const active = { ...withOneSetDone(), startedAt: Date.now() - 2 * 3_600_000 };
    const saved = await saveSession('u1', active, undefined, Date.now() - 4 * 3_600_000);
    expect(saved.endedAt).toBe(active.startedAt);
  });

  it('writes the workout under the user with its own id and a server end time', async () => {
    mockSetDoc.mockResolvedValue(undefined);
    const active = withOneSetDone();

    const saved = await saveSession('u1', active);

    expect(mockSetDoc).toHaveBeenCalledTimes(1);
    const [ref, data] = mockSetDoc.mock.calls[0] as unknown as [
      { path: string },
      Record<string, unknown>,
    ];
    expect(ref.path).toBe(`users/u1/sessions/${active.id}`);
    expect(data).toMatchObject({
      title: 'Push',
      dayOfWeek: 'mon',
      totalSets: 1,
      totalVolume: 400,
      xpEarned: 0,
      endedAt: 'SERVER_TS',
    });
    expect((data.startedAt as { toMillis(): number }).toMillis()).toBe(1_000_000);
    expect(Object.keys(data).sort()).toEqual(
      [
        'dayOfWeek',
        'endedAt',
        'exercises',
        'startedAt',
        'title',
        'totalSets',
        'totalVolume',
        'xpEarned',
      ].sort(),
    );
    expect(saved).toMatchObject({ id: active.id, startedAt: 1_000_000, totalSets: 1 });
  });

  it('refuses to save a workout with nothing ticked, without touching Firestore', async () => {
    const empty = createSession('u1', 'mon', day, 1);
    await expect(saveSession('u1', empty)).rejects.toMatchObject({ code: 'nothing-logged' });
    expect(mockSetDoc).not.toHaveBeenCalled();
  });

  it('gives up with a timeout error when the server does not answer', async () => {
    jest.useFakeTimers();
    try {
      mockSetDoc.mockReturnValue(new Promise(() => {}));
      const pending = saveSession('u1', withOneSetDone());
      const assertion = expect(pending).rejects.toBeInstanceOf(SessionSaveError);
      await jest.advanceTimersByTimeAsync(10_001);
      await assertion;
    } finally {
      jest.useRealTimers();
    }
  });

  it('passes a write error through', async () => {
    mockSetDoc.mockRejectedValue({ code: 'permission-denied' });
    await expect(saveSession('u1', withOneSetDone())).rejects.toEqual({
      code: 'permission-denied',
    });
  });
});

describe('parseSession', () => {
  const stored = (over: Record<string, unknown> = {}) => {
    const { Timestamp } = jest.requireMock('firebase/firestore') as {
      Timestamp: { fromMillis(ms: number): unknown };
    };
    return {
      title: 'Push',
      dayOfWeek: 'mon',
      exercises: [
        {
          exerciseId: 'bench',
          name: 'Bench Press',
          primaryMuscles: ['chest'],
          secondaryMuscles: [],
          sets: [{ reps: 8, weight: 50, done: true }],
        },
      ],
      totalVolume: 400,
      totalSets: 1,
      xpEarned: 0,
      startedAt: Timestamp.fromMillis(1_000),
      endedAt: Timestamp.fromMillis(61_000),
      ...over,
    };
  };

  it('turns a stored document into a session', () => {
    expect(parseSession('abc', stored())).toMatchObject({
      id: 'abc',
      title: 'Push',
      startedAt: 1_000,
      endedAt: 61_000,
      totalSets: 1,
    });
  });

  it('rejects documents that no longer match the schema', () => {
    expect(parseSession('a', stored({ exercises: [] }))).toBeNull();
    expect(parseSession('a', stored({ totalVolume: -1 }))).toBeNull();
    expect(parseSession('a', stored({ dayOfWeek: 'someday' }))).toBeNull();
    expect(parseSession('a', stored({ startedAt: 'yesterday' }))).toBeNull();
    expect(parseSession('a', stored({ endedAt: null }))).toBeNull();
    expect(parseSession('a', null)).toBeNull();
    expect(parseSession('a', 'nope')).toBeNull();
  });
});

describe('deleteSession', () => {
  it('deletes the session document', async () => {
    mockDeleteDoc.mockResolvedValue(undefined);
    await deleteSession('u1', 's1');
    expect(mockDeleteDoc).toHaveBeenCalledWith({ path: 'users/u1/sessions/s1' });
  });
});

describe('saveSession with a reward', () => {
  const { writeBatch, getDoc } = jest.requireMock('firebase/firestore') as {
    writeBatch: jest.Mock;
    getDoc: jest.Mock;
  };

  const reward = {
    breakdown: { total: 60 },
    patch: {
      xp: 60,
      level: 1,
      streak: { current: 1, best: 1, lastWorkoutDate: '2026-12-16' },
      totals: { workouts: 1, sets: 1, volume: 400, seconds: 60 },
      achievements: { 'first-workout': '2026-12-16' },
    },
  } as unknown as Parameters<typeof saveSession>[2];

  const batch = { set: jest.fn(), update: jest.fn(), commit: jest.fn() };
  beforeEach(() => {
    batch.set.mockReset();
    batch.update.mockReset();
    batch.commit.mockReset().mockResolvedValue(undefined);
    writeBatch.mockReset().mockReturnValue(batch);
    getDoc.mockReset();
  });

  it('writes the workout and the profile update together, tied by lastSessionId', async () => {
    const active = withOneSetDone();
    await saveSession('u1', active, reward);

    expect(mockSetDoc).not.toHaveBeenCalled();
    expect(batch.commit).toHaveBeenCalledTimes(1);
    const [sessionRef, sessionData] = batch.set.mock.calls[0];
    expect(sessionRef.path).toBe(`users/u1/sessions/${active.id}`);
    expect(sessionData).toMatchObject({ xpEarned: 60, endedAt: 'SERVER_TS' });
    const [userRef, patch] = batch.update.mock.calls[0];
    expect(userRef.path).toBe('users/u1');
    expect(patch).toEqual({ ...reward!.patch, lastSessionId: active.id });
  });

  it('counts a retry as saved when the workout already exists', async () => {
    batch.commit.mockRejectedValue({ code: 'permission-denied' });
    getDoc.mockResolvedValue({ exists: () => true });
    await expect(saveSession('u1', withOneSetDone(), reward)).resolves.toMatchObject({
      totalSets: 1,
    });
  });

  it('still fails with permission-denied when the workout is not there', async () => {
    batch.commit.mockRejectedValue({ code: 'permission-denied' });
    getDoc.mockResolvedValue({ exists: () => false });
    await expect(saveSession('u1', withOneSetDone(), reward)).rejects.toEqual({
      code: 'permission-denied',
    });
  });

  it('does not look the workout up for other errors', async () => {
    batch.commit.mockRejectedValue({ code: 'unavailable' });
    await expect(saveSession('u1', withOneSetDone(), reward)).rejects.toEqual({
      code: 'unavailable',
    });
    expect(getDoc).not.toHaveBeenCalled();
  });
});
