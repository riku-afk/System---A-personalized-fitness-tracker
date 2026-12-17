import { getDoc, getDocs, writeBatch } from 'firebase/firestore';

import { emptyWeekPlan } from '@/features/plan/anatomy';
import type { Session } from '@/features/sessions/logic';
import type { PlanDay } from '@/lib/schemas';
import type { GuestProfile } from '@/store/guest';

import {
  importGuestData,
  inspectAccount,
  mergeAchievements,
  mergeStreak,
  type GuestSnapshot,
} from './api';

jest.mock('@/lib/firebase', () => ({ auth: {}, db: { name: 'db' } }));
jest.mock('@/lib/env', () => ({ googleClientIds: { web: '', android: '', ios: '' } }));
jest.mock('@react-native-google-signin/google-signin', () => ({ GoogleSignin: {} }));
jest.mock('@firebase/auth', () => ({ GoogleAuthProvider: {}, EmailAuthProvider: {} }));
jest.mock('firebase/firestore', () => {
  class Timestamp {
    millis: number;
    constructor(millis: number) {
      this.millis = millis;
    }
    static fromMillis(millis: number) {
      return new Timestamp(millis);
    }
    toDate() {
      return new Date(this.millis);
    }
  }
  const path = (parts: unknown[]) => parts.filter((p) => typeof p === 'string').join('/');
  return {
    Timestamp,
    collection: jest.fn((_db: unknown, ...parts: string[]) => ({ path: path(parts), kind: 'col' })),
    doc: jest.fn((first: { path?: string } | unknown, ...parts: string[]) => ({
      path:
        first && typeof first === 'object' && 'path' in first
          ? `${(first as { path: string }).path}/${parts.join('/')}`
          : path(parts),
      id: parts.at(-1),
    })),
    query: jest.fn((source: unknown) => source),
    limit: jest.fn(),
    getDoc: jest.fn(),
    getDocs: jest.fn(),
    writeBatch: jest.fn(),
    deleteDoc: jest.fn(),
    serverTimestamp: jest.fn(() => 'SERVER_TS'),
  };
});

const mockGetDoc = jest.mocked(getDoc);
const mockGetDocs = jest.mocked(getDocs);
const mockBatch = jest.mocked(writeBatch);

interface Op {
  type: 'set' | 'update' | 'delete';
  path: string;
  data?: Record<string, unknown>;
}
let commits: Op[][];

/** The account's stored documents by collection path, and the profile document. */
let cloud: {
  users: Record<string, Record<string, unknown> | null>;
  collections: Record<string, { id: string; data: unknown }[]>;
};

const planDay = (title: string): PlanDay => ({
  title,
  restDay: false,
  exercises: [
    {
      id: 'bench',
      name: 'Bench Press',
      sets: 2,
      reps: 8,
      primaryMuscles: ['chest'],
      secondaryMuscles: [],
      order: 0,
    },
  ],
});

const profileDoc = (over: Record<string, unknown> = {}) => ({
  username: 'cloud_user',
  email: 'a@b.com',
  sex: 'female',
  birthday: { toDate: () => new Date('1990-01-01') },
  profileComplete: true,
  xp: 100,
  level: 1,
  streak: { current: 2, best: 5, lastWorkoutDate: '2026-12-01' },
  totals: { workouts: 3, sets: 30, volume: 3000, seconds: 3600 },
  achievements: { first: '2026-11-01' },
  settings: { theme: 'system', notifications: false, reminderTime: '18:00', restSeconds: 90 },
  ...over,
});

const session = (id: string, startedAt: number, xpEarned: number): Session => ({
  id,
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
  xpEarned,
  startedAt,
  endedAt: startedAt + 45 * 60_000,
});

const guestProfile: GuestProfile = {
  username: 'pip',
  sex: 'male',
  birthday: '1995-04-02T00:00:00.000Z',
  createdAt: 1,
  coins: 0,
  lastRewardDay: 0,
  pet: null,
  xp: 150,
  level: 1,
  streak: { current: 1, best: 1, lastWorkoutDate: '2026-12-10' },
  totals: { workouts: 2, sets: 2, volume: 800, seconds: 5400 },
  achievements: { first: '2026-12-01', volume: '2026-12-10' },
  settings: { theme: 'dark', notifications: true, reminderTime: '07:00', restSeconds: 90 },
};

const T0 = new Date('2026-06-01T10:00:00Z').getTime();
function guest(over: Partial<GuestSnapshot> = {}): GuestSnapshot {
  return {
    profile: guestProfile,
    plan: { ...emptyWeekPlan(), mon: planDay('Push'), tue: planDay('Pull') },
    sessions: [session('b2', T0 + 86_400_000, 90), session('a1', T0, 60)],
    backups: [],
    ...over,
  };
}

beforeEach(() => {
  jest.clearAllMocks();
  commits = [];
  cloud = { users: { u1: profileDoc() }, collections: {} };
  mockGetDoc.mockImplementation((async (ref: { path: string }) => {
    const data = cloud.users[ref.path.replace('users/', '')];
    return { exists: () => Boolean(data), data: () => data };
  }) as never);
  mockGetDocs.mockImplementation((async (source: { path: string }) => {
    const docs = (cloud.collections[source.path] ?? []).map((d) => ({
      id: d.id,
      data: () => d.data,
      ref: { path: `${source.path}/${d.id}` },
    }));
    return { docs, empty: docs.length === 0 };
  }) as never);
  mockBatch.mockImplementation((() => {
    const ops: Op[] = [];
    const batch = {
      set: (ref: { path: string }, data: Record<string, unknown>) => (
        ops.push({ type: 'set', path: ref.path, data }),
        batch
      ),
      update: (ref: { path: string }, data: Record<string, unknown>) => (
        ops.push({ type: 'update', path: ref.path, data }),
        batch
      ),
      delete: (ref: { path: string }) => (ops.push({ type: 'delete', path: ref.path }), batch),
      commit: async () => void commits.push(ops),
    };
    return batch;
  }) as never);
});

const sessionWrites = () =>
  commits.filter((ops) => ops.some((o) => o.path.startsWith('users/u1/sessions/')));

describe('merging two streaks and badge lists', () => {
  it('keeps the best streak and the one that was kept up more recently', () => {
    const a = { current: 2, best: 5, lastWorkoutDate: '2026-12-01' };
    const b = { current: 1, best: 3, lastWorkoutDate: '2026-12-10' };
    expect(mergeStreak(a, b)).toEqual({ current: 1, best: 5, lastWorkoutDate: '2026-12-10' });
    expect(mergeStreak(b, { current: 0, best: 0, lastWorkoutDate: null }).current).toBe(1);
  });

  it('unions badges and keeps the earlier date', () => {
    expect(
      mergeAchievements({ a: '2026-02-01', b: '2026-03-01' }, { b: '2026-01-01', c: '2026-04-01' }),
    ).toEqual({
      a: '2026-02-01',
      b: '2026-01-01',
      c: '2026-04-01',
    });
  });
});

describe('inspectAccount', () => {
  it('reports a new account (no profile) as empty', async () => {
    cloud.users.u1 = null;
    expect(await inspectAccount('u1')).toMatchObject({ profile: null, hasData: false });
  });

  it('treats a profile with progress, a plan or workouts as data worth protecting', async () => {
    expect((await inspectAccount('u1')).hasData).toBe(true);
    cloud.users.u1 = profileDoc({ xp: 0, totals: { workouts: 0, sets: 0, volume: 0, seconds: 0 } });
    expect((await inspectAccount('u1')).hasData).toBe(false);
    cloud.collections['users/u1/sessions'] = [{ id: 's', data: {} }];
    expect((await inspectAccount('u1')).hasData).toBe(true);
  });
});

describe('importGuestData', () => {
  it('uploads workouts oldest first, each with the XP it earned, and skips ones already there', async () => {
    cloud.users.u1 = profileDoc({ xp: 0, totals: { workouts: 0, sets: 0, volume: 0, seconds: 0 } });
    cloud.collections['users/u1/sessions'] = [{ id: 'a1', data: {} }];
    const progress = jest.fn();

    await importGuestData('u1', guest(), 'merge', progress);

    const writes = sessionWrites();
    expect(writes).toHaveLength(1);
    const [set, update] = writes[0];
    expect(set.path).toBe('users/u1/sessions/b2');
    expect(set.data).toMatchObject({ xpEarned: 90, imported: true, title: 'Push' });
    expect(update).toMatchObject({ type: 'update', path: 'users/u1' });
    expect(update.data).toMatchObject({ xp: 90, lastSessionId: 'b2' });
    expect(progress).toHaveBeenLastCalledWith({ done: 1, total: 1 });
  });

  it('adds XP and lifetime totals step by step on top of the account', async () => {
    await importGuestData('u1', guest(), 'merge', jest.fn());
    const updates = sessionWrites().map((ops) => ops[1].data);
    expect(updates.map((u) => [u?.lastSessionId, u?.xp])).toEqual([
      ['a1', 160],
      ['b2', 250],
    ]);
    expect(updates[1]?.totals).toMatchObject({ workouts: 5, sets: 32, volume: 3800 });
  });

  it('merge keeps the account plan, fills its empty days, and merges streak and badges', async () => {
    cloud.collections['users/u1/plan'] = [{ id: 'mon', data: planDay('Cloud push') }];
    await importGuestData('u1', guest(), 'merge', jest.fn());

    const planOps = commits.flat().filter((o) => o.path.startsWith('users/u1/plan/'));
    expect(planOps.map((o) => o.path)).toEqual(['users/u1/plan/tue']);

    const final = commits.at(-1)?.[0];
    expect(final?.data?.streak).toEqual({ current: 1, best: 5, lastWorkoutDate: '2026-12-10' });
    expect(final?.data?.achievements).toEqual({ first: '2026-11-01', volume: '2026-12-10' });
  });

  it('replace takes the whole plan and backups from the phone and its exact totals', async () => {
    cloud.users.u1 = profileDoc({
      xp: 0,
      streak: { current: 0, best: 0, lastWorkoutDate: null },
      totals: { workouts: 0, sets: 0, volume: 0, seconds: 0 },
      achievements: {},
    });
    const backup = {
      id: 'bk',
      source: 'PPL',
      createdAt: 1,
      coins: 0,
      lastRewardDay: 0,
      pet: null,
      days: { ...emptyWeekPlan(), mon: planDay('Old') },
    };
    await importGuestData('u1', guest({ backups: [backup] }), 'replace', jest.fn());

    const paths = commits.flat().map((o) => o.path);
    expect(paths).toEqual(expect.arrayContaining(['users/u1/plan/mon', 'users/u1/plan/tue']));
    expect(paths.some((p) => p.startsWith('users/u1/planBackups/'))).toBe(true);

    const final = commits.at(-1)?.[0];
    expect(final?.data).toMatchObject({
      streak: guestProfile.streak,
      achievements: guestProfile.achievements,
      totals: guestProfile.totals,
    });
  });

  it('never writes a time in the future', async () => {
    const future = session('f1', Date.now() + 10 * 86_400_000, 10);
    await importGuestData('u1', guest({ sessions: [future] }), 'merge', jest.fn());
    const written = sessionWrites()[0][0].data as {
      startedAt: { millis: number };
      endedAt: { millis: number };
    };
    expect(written.endedAt.millis).toBeLessThan(Date.now());
    expect(written.startedAt.millis).toBeLessThanOrEqual(written.endedAt.millis);
  });

  it('stops at the first failure, leaving the later workouts for a retry', async () => {
    let calls = 0;
    mockBatch.mockImplementation((() => {
      const ops: Op[] = [];
      const batch = {
        set: (ref: { path: string }) => (ops.push({ type: 'set', path: ref.path }), batch),
        update: (ref: { path: string }) => (ops.push({ type: 'update', path: ref.path }), batch),
        delete: () => batch,
        commit: async () => {
          calls += 1;
          if (ops.some((o) => o.path.includes('/sessions/')) && calls > 2)
            throw new Error('offline');
          commits.push(ops);
        },
      };
      return batch;
    }) as never);

    await expect(importGuestData('u1', guest(), 'merge', jest.fn())).rejects.toThrow('offline');
    expect(sessionWrites()).toHaveLength(1);
  });
});
