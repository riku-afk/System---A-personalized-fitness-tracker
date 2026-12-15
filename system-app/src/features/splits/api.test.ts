import { getDocs, runTransaction, setDoc, updateDoc, writeBatch } from 'firebase/firestore';

import { emptyWeekPlan } from '@/features/plan/anatomy';
import type { PlanDay, SplitContent } from '@/lib/schemas';

import {
  SplitError,
  applyWeekToPlan,
  castVote,
  createSplit,
  parseSplit,
  reportSplit,
  renameAuthorOnSplits,
  restoreLatestBackup,
  updateSplit,
} from './api';

jest.mock('@/lib/firebase', () => ({ db: { name: 'db' } }));
jest.mock('firebase/firestore', () => {
  class Timestamp {
    millis: number;
    constructor(millis: number) {
      this.millis = millis;
    }
    toDate() {
      return new Date(this.millis);
    }
  }
  return {
    Timestamp,
    collection: jest.fn((_db: unknown, ...path: string[]) => ({ path: path.join('/') })),
    deleteDoc: jest.fn(),
    doc: jest.fn((base: unknown, ...path: string[]) => ({
      path: [(base as { path?: string }).path, ...path].filter(Boolean).join('/'),
    })),
    getDoc: jest.fn(),
    getDocs: jest.fn(),
    limit: jest.fn(),
    orderBy: jest.fn(),
    query: jest.fn((ref: unknown) => ref),
    runTransaction: jest.fn(),
    serverTimestamp: jest.fn(() => 'SERVER_TS'),
    setDoc: jest.fn(),
    updateDoc: jest.fn(),
    where: jest.fn(),
    writeBatch: jest.fn(),
  };
});

const mockSetDoc = jest.mocked(setDoc);
const mockUpdateDoc = jest.mocked(updateDoc);
const mockGetDocs = jest.mocked(getDocs);
const mockTransaction = jest.mocked(runTransaction);
const mockWriteBatch = jest.mocked(writeBatch);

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
      order: 5,
    },
  ],
};

const content: SplitContent = {
  name: 'My Split',
  description: 'Three days',
  visibility: 'public',
  days: { mon: push },
};

interface Ref {
  path: string;
}

/** A fake transaction over an in-memory map of path -> data. */
function fakeTransaction(store: Record<string, Record<string, unknown>>) {
  const tx = {
    get: jest.fn(async (ref: Ref) => ({
      exists: () => ref.path in store,
      data: () => store[ref.path],
    })),
    set: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  };
  mockTransaction.mockImplementation(((_db: unknown, fn: (t: typeof tx) => Promise<unknown>) =>
    fn(tx)) as unknown as typeof runTransaction);
  return tx;
}

function fakeBatch() {
  const batch = {
    set: jest.fn(),
    delete: jest.fn(),
    commit: jest.fn().mockResolvedValue(undefined),
  };
  mockWriteBatch.mockReturnValue(batch as unknown as ReturnType<typeof writeBatch>);
  return batch;
}

beforeEach(() => jest.clearAllMocks());

describe('createSplit', () => {
  it('writes a new split with zeroed counters, the author and server times', async () => {
    mockSetDoc.mockResolvedValue(undefined);
    const id = await createSplit({ uid: 'u1', username: 'jane' }, content);

    const [ref, data] = mockSetDoc.mock.calls[0] as unknown as [Ref, Record<string, unknown>];
    expect(ref.path).toBe(`splits/${id}`);
    expect(id).toMatch(/^[A-Za-z0-9]{1,40}$/);
    expect(data).toMatchObject({
      name: 'My Split',
      visibility: 'public',
      authorUid: 'u1',
      authorUsername: 'jane',
      hidden: false,
      upvotes: 0,
      downvotes: 0,
      score: 0,
      reportCount: 0,
      createdAt: 'SERVER_TS',
      updatedAt: 'SERVER_TS',
    });
  });

  it('renumbers exercises from their position', async () => {
    mockSetDoc.mockResolvedValue(undefined);
    await createSplit({ uid: 'u1', username: 'jane' }, content);
    const data = mockSetDoc.mock.calls[0][1] as { days: { mon: PlanDay } };
    expect(data.days.mon.exercises[0].order).toBe(0);
  });

  it.each([
    ['a short name', { name: 'ab' }],
    ['an offensive name', { name: 'Fuck this split' }],
    ['an offensive description', { description: 'total shit' }],
    ['no days', { days: {} }],
    ['only a rest day', { days: { mon: { title: 'Rest', restDay: true, exercises: [] } } }],
  ])('refuses %s without writing', async (_label, over) => {
    await expect(
      createSplit({ uid: 'u1', username: 'jane' }, { ...content, ...over } as SplitContent),
    ).rejects.toThrow();
    expect(mockSetDoc).not.toHaveBeenCalled();
  });
});

describe('updateSplit', () => {
  it('sends only the editable fields', async () => {
    mockUpdateDoc.mockResolvedValue(undefined);
    await updateSplit('s1', content);
    const [ref, data] = mockUpdateDoc.mock.calls[0] as unknown as [Ref, Record<string, unknown>];
    expect(ref.path).toBe('splits/s1');
    expect(Object.keys(data).sort()).toEqual(
      ['days', 'description', 'name', 'updatedAt', 'visibility'].sort(),
    );
  });
});

describe('parseSplit', () => {
  const stored = {
    ...content,
    authorUid: 'u1',
    authorUsername: 'jane',
    hidden: false,
    upvotes: 2,
    downvotes: 1,
    score: 1,
    reportCount: 0,
  };

  it('parses a valid split', () => {
    expect(parseSplit('s1', stored)).toMatchObject({ id: 's1', name: 'My Split', score: 1 });
  });

  it('rejects data that no longer matches', () => {
    expect(parseSplit('s1', { ...stored, upvotes: 'many' })).toBeNull();
    expect(parseSplit('s1', { ...stored, name: '' })).toBeNull();
    expect(parseSplit('s1', null)).toBeNull();
  });
});

describe('castVote', () => {
  const split = { upvotes: 4, downvotes: 1 };

  it('records a new upvote and bumps the counters', async () => {
    const tx = fakeTransaction({ 'splits/s1': split });
    const result = await castVote('s1', 'u1', 1);
    expect(tx.set).toHaveBeenCalledWith({ path: 'splits/s1/votes/u1' }, { value: 1 });
    expect(tx.update).toHaveBeenCalledWith(
      { path: 'splits/s1' },
      { upvotes: 5, downvotes: 1, score: 4 },
    );
    expect(result).toEqual({ vote: 1, upvotes: 5, downvotes: 1, score: 4 });
  });

  it('flips an upvote to a downvote', async () => {
    const tx = fakeTransaction({ 'splits/s1': split, 'splits/s1/votes/u1': { value: 1 } });
    const result = await castVote('s1', 'u1', -1);
    expect(tx.set).toHaveBeenCalledWith({ path: 'splits/s1/votes/u1' }, { value: -1 });
    expect(result).toMatchObject({ upvotes: 3, downvotes: 2, score: 1 });
  });

  it('clears a vote by deleting the vote doc', async () => {
    const tx = fakeTransaction({ 'splits/s1': split, 'splits/s1/votes/u1': { value: -1 } });
    const result = await castVote('s1', 'u1', 0);
    expect(tx.delete).toHaveBeenCalledWith({ path: 'splits/s1/votes/u1' });
    expect(result).toMatchObject({ vote: 0, upvotes: 4, downvotes: 0, score: 4 });
  });

  it('writes nothing when the vote did not change', async () => {
    const tx = fakeTransaction({ 'splits/s1': split, 'splits/s1/votes/u1': { value: 1 } });
    await castVote('s1', 'u1', 1);
    expect(tx.set).not.toHaveBeenCalled();
    expect(tx.update).not.toHaveBeenCalled();
    expect(tx.delete).not.toHaveBeenCalled();
  });

  it('fails clearly when the split was deleted', async () => {
    fakeTransaction({});
    await expect(castVote('s1', 'u1', 1)).rejects.toMatchObject({ code: 'split-gone' });
  });
});

describe('reportSplit', () => {
  it('files the report and counts it', async () => {
    const tx = fakeTransaction({ 'splits/s1': { reportCount: 1 } });
    const result = await reportSplit('s1', 'u1', { reason: 'spam', details: ' too many ads ' });
    expect(tx.set).toHaveBeenCalledWith(
      { path: 'splits/s1/reports/u1' },
      { reason: 'spam', details: 'too many ads', createdAt: 'SERVER_TS' },
    );
    expect(tx.update).toHaveBeenCalledWith(
      { path: 'splits/s1' },
      { reportCount: 2, hidden: false },
    );
    expect(result).toEqual({ hidden: false });
  });

  it('omits empty details and hides the split on the fifth report', async () => {
    const tx = fakeTransaction({ 'splits/s1': { reportCount: 4 } });
    const result = await reportSplit('s1', 'u1', { reason: 'offensive' });
    expect(tx.set).toHaveBeenCalledWith(
      { path: 'splits/s1/reports/u1' },
      { reason: 'offensive', createdAt: 'SERVER_TS' },
    );
    expect(tx.update).toHaveBeenCalledWith({ path: 'splits/s1' }, { reportCount: 5, hidden: true });
    expect(result).toEqual({ hidden: true });
  });

  it('refuses a second report from the same user', async () => {
    const tx = fakeTransaction({
      'splits/s1': { reportCount: 1 },
      'splits/s1/reports/u1': { reason: 'spam' },
    });
    await expect(reportSplit('s1', 'u1', { reason: 'spam' })).rejects.toMatchObject({
      code: 'already-reported',
    });
    expect(tx.update).not.toHaveBeenCalled();
  });

  it('rejects an unknown reason before touching the database', async () => {
    await expect(
      reportSplit('s1', 'u1', { reason: 'dislike' as unknown as 'spam' }),
    ).rejects.toThrow();
    expect(mockTransaction).not.toHaveBeenCalled();
  });
});

describe('applyWeekToPlan', () => {
  const week = { ...emptyWeekPlan(), mon: push };

  it('backs up the current plan, then replaces all seven days', async () => {
    const batch = fakeBatch();
    mockGetDocs.mockResolvedValue({ docs: [] } as unknown as Awaited<ReturnType<typeof getDocs>>);

    await applyWeekToPlan('u1', week, { ...emptyWeekPlan(), tue: push }, 'My old plan');

    const backupCall = batch.set.mock.calls.find(([ref]) =>
      (ref as Ref).path.startsWith('users/u1/planBackups/'),
    );
    expect(backupCall?.[1]).toMatchObject({ source: 'My old plan', createdAt: 'SERVER_TS' });
    expect((backupCall?.[1] as { days: { tue: PlanDay } }).days.tue.title).toBe('Push');

    const written = batch.set.mock.calls.filter(([ref]) => (ref as Ref).path.includes('/plan/'));
    expect(written.map(([ref]) => (ref as Ref).path)).toEqual(['users/u1/plan/mon']);
    expect(batch.delete.mock.calls.map(([ref]) => (ref as Ref).path)).toEqual([
      'users/u1/plan/tue',
      'users/u1/plan/wed',
      'users/u1/plan/thu',
      'users/u1/plan/fri',
      'users/u1/plan/sat',
      'users/u1/plan/sun',
    ]);
    expect(batch.commit).toHaveBeenCalledTimes(1);
  });

  it('skips the backup when the current plan is empty', async () => {
    const batch = fakeBatch();
    await applyWeekToPlan('u1', week, emptyWeekPlan(), 'PPL');
    expect(mockGetDocs).not.toHaveBeenCalled();
    expect(batch.set.mock.calls.some(([ref]) => (ref as Ref).path.includes('planBackups'))).toBe(
      false,
    );
  });

  it('prunes old backups so only the latest five are kept', async () => {
    const batch = fakeBatch();
    const old = (n: number) => ({ id: `b${n}`, ref: { path: `users/u1/planBackups/b${n}` } });
    mockGetDocs.mockResolvedValue({
      docs: [1, 2, 3, 4, 5, 6, 7].map(old),
    } as unknown as Awaited<ReturnType<typeof getDocs>>);

    await applyWeekToPlan('u1', week, { ...emptyWeekPlan(), tue: push }, 'x');

    const deleted = batch.delete.mock.calls.map(([ref]) => (ref as Ref).path);
    expect(deleted).toEqual(
      expect.arrayContaining(['users/u1/planBackups/b5', 'users/u1/planBackups/b7']),
    );
    expect(deleted).not.toContain('users/u1/planBackups/b4');
  });
});

describe('restoreLatestBackup', () => {
  it('puts the backup back and removes it', async () => {
    const batch = fakeBatch();
    const days = { ...emptyWeekPlan(), wed: push };
    mockGetDocs.mockResolvedValue({
      docs: [{ id: 'b1', data: () => ({ source: 'PPL', days, createdAt: undefined }) }],
    } as unknown as Awaited<ReturnType<typeof getDocs>>);

    const restored = await restoreLatestBackup('u1');

    expect(restored.source).toBe('PPL');
    expect(batch.set.mock.calls.map(([ref]) => (ref as Ref).path)).toEqual(['users/u1/plan/wed']);
    expect(batch.delete.mock.calls.map(([ref]) => (ref as Ref).path)).toContain(
      'users/u1/planBackups/b1',
    );
    expect(batch.commit).toHaveBeenCalled();
  });

  it('throws when there is no backup', async () => {
    mockGetDocs.mockResolvedValue({ docs: [] } as unknown as Awaited<ReturnType<typeof getDocs>>);
    await expect(restoreLatestBackup('u1')).rejects.toBeInstanceOf(SplitError);
  });
});

describe('renameAuthorOnSplits', () => {
  it('shows the new username on every split the user owns', async () => {
    const batch = fakeBatch();
    mockGetDocs.mockResolvedValue({
      docs: [{ ref: { path: 'splits/a' } }, { ref: { path: 'splits/b' } }],
    } as unknown as Awaited<ReturnType<typeof getDocs>>);
    (batch as unknown as { update: jest.Mock }).update = jest.fn();

    await renameAuthorOnSplits('u1', 'jane_new');

    const update = (batch as unknown as { update: jest.Mock }).update;
    expect(update).toHaveBeenCalledTimes(2);
    expect(update).toHaveBeenCalledWith(
      { path: 'splits/a' },
      { authorUsername: 'jane_new', updatedAt: 'SERVER_TS' },
    );
    expect(batch.commit).toHaveBeenCalledTimes(1);
  });
});
