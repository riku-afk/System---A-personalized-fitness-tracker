import { deleteDoc, getDoc, runTransaction, updateDoc, writeBatch } from 'firebase/firestore';

import { deleteAllDocs } from '@/lib/deleteAll';

import { deleteAccountData, updateProfile, updateSettings } from './api';
import { deleteMySplits, renameAuthorOnSplits } from '@/features/splits/api';

jest.mock('@/lib/firebase', () => ({ db: { name: 'db' } }));
jest.mock('firebase/firestore', () => ({
  Timestamp: { fromDate: (d: Date) => ({ millis: d.getTime() }) },
  collection: jest.fn((_db: unknown, ...path: string[]) => ({ path: path.join('/') })),
  deleteDoc: jest.fn(),
  doc: jest.fn((_db: unknown, ...path: string[]) => ({ path: path.join('/') })),
  getDoc: jest.fn(),
  runTransaction: jest.fn(),
  updateDoc: jest.fn(),
  writeBatch: jest.fn(),
}));
jest.mock('@/lib/deleteAll', () => ({ deleteAllDocs: jest.fn() }));
jest.mock('@/features/splits/api', () => ({
  deleteMySplits: jest.fn(),
  renameAuthorOnSplits: jest.fn(),
}));

const mockUpdateDoc = jest.mocked(updateDoc);
const mockDeleteDoc = jest.mocked(deleteDoc);
const mockGetDoc = jest.mocked(getDoc);
const mockTransaction = jest.mocked(runTransaction);
const mockWriteBatch = jest.mocked(writeBatch);
const mockDeleteAll = jest.mocked(deleteAllDocs);
const mockRename = jest.mocked(renameAuthorOnSplits);
const mockDeleteSplits = jest.mocked(deleteMySplits);

interface Ref {
  path: string;
}

const owner = { uid: 'u1', email: 'Jane@Example.com' };
const input = { username: 'jane', sex: 'female' as const, birthday: new Date(1995, 5, 15) };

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

beforeEach(() => {
  jest.clearAllMocks();
  mockRename.mockResolvedValue(undefined);
});

describe('updateSettings', () => {
  it('writes only the fields that changed, as dotted paths', async () => {
    mockUpdateDoc.mockResolvedValue(undefined);
    await updateSettings('u1', { theme: 'dark', reminderTime: '06:30' });
    expect(mockUpdateDoc).toHaveBeenCalledWith(
      { path: 'users/u1' },
      { 'settings.theme': 'dark', 'settings.reminderTime': '06:30' },
    );
  });

  it('does nothing for an empty patch', async () => {
    await updateSettings('u1', {});
    expect(mockUpdateDoc).not.toHaveBeenCalled();
  });

  it.each([
    ['an unknown theme', { theme: 'neon' }],
    ['a reminder time that is not HH:mm', { reminderTime: '6pm' }],
    ['a notifications flag that is not a boolean', { notifications: 'yes' }],
  ])('rejects %s without writing', async (_label, patch) => {
    await expect(updateSettings('u1', patch as never)).rejects.toThrow();
    expect(mockUpdateDoc).not.toHaveBeenCalled();
  });
});

describe('updateProfile', () => {
  it('updates sex and birthday without touching username claims when the name is unchanged', async () => {
    const tx = fakeTransaction({});
    const renamed = await updateProfile(owner, 'jane', input);
    expect(renamed).toBe(false);
    expect(tx.get).not.toHaveBeenCalled();
    expect(tx.set).not.toHaveBeenCalled();
    expect(tx.delete).not.toHaveBeenCalled();
    expect(tx.update).toHaveBeenCalledWith(
      { path: 'users/u1' },
      expect.objectContaining({ username: 'jane', sex: 'female' }),
    );
    expect(mockRename).not.toHaveBeenCalled();
  });

  it('claims the new username and releases the old one in one transaction', async () => {
    const tx = fakeTransaction({ 'usernames/jane': { uid: 'u1', email: 'jane@example.com' } });
    const renamed = await updateProfile(owner, 'jane', { ...input, username: ' Jane_New ' });

    expect(renamed).toBe(true);
    expect(tx.set).toHaveBeenCalledWith(
      { path: 'usernames/jane_new' },
      { uid: 'u1', email: 'jane@example.com' },
    );
    expect(tx.delete).toHaveBeenCalledWith({ path: 'usernames/jane' });
    expect(tx.update).toHaveBeenCalledWith(
      { path: 'users/u1' },
      expect.objectContaining({ username: 'jane_new' }),
    );
  });

  it("refreshes the author name on the user's splits after a rename", async () => {
    fakeTransaction({ 'usernames/jane': { uid: 'u1' } });
    await updateProfile(owner, 'jane', { ...input, username: 'jane_new' });
    expect(mockRename).toHaveBeenCalledWith('u1', 'jane_new');
  });

  it('still succeeds when refreshing split names fails', async () => {
    fakeTransaction({ 'usernames/jane': { uid: 'u1' } });
    mockRename.mockRejectedValue(new Error('offline'));
    await expect(updateProfile(owner, 'jane', { ...input, username: 'jane_new' })).resolves.toBe(
      true,
    );
  });

  it('refuses a username somebody else has claimed', async () => {
    const tx = fakeTransaction({ 'usernames/taken': { uid: 'someone-else' } });
    await expect(
      updateProfile(owner, 'jane', { ...input, username: 'taken' }),
    ).rejects.toMatchObject({ code: 'username-taken' });
    expect(tx.update).not.toHaveBeenCalled();
    expect(tx.delete).not.toHaveBeenCalled();
  });

  it('does not delete a claim that belongs to another user', async () => {
    const tx = fakeTransaction({ 'usernames/jane': { uid: 'someone-else' } });
    await updateProfile(owner, 'jane', { ...input, username: 'jane_new' });
    expect(tx.delete).not.toHaveBeenCalled();
  });

  it.each([
    ['a too-short username', { username: 'ab' }],
    ['a birthday under 13', { birthday: new Date() }],
    ['a bad sex', { sex: 'other' }],
  ])('rejects %s before touching the database', async (_label, over) => {
    await expect(updateProfile(owner, 'jane', { ...input, ...over } as never)).rejects.toThrow();
    expect(mockTransaction).not.toHaveBeenCalled();
  });
});

describe('deleteAccountData', () => {
  const batch = { delete: jest.fn(), commit: jest.fn().mockResolvedValue(undefined) };

  beforeEach(() => {
    mockWriteBatch.mockReturnValue(batch as unknown as ReturnType<typeof writeBatch>);
    mockGetDoc.mockImplementation((async (ref: Ref) => {
      if (ref.path === 'users/u1')
        return { exists: () => true, data: () => ({ username: 'jane' }) };
      if (ref.path === 'usernames/jane') return { exists: () => true, data: () => ({ uid: 'u1' }) };
      return { exists: () => false, data: () => undefined };
    }) as unknown as typeof getDoc);
  });

  it('removes sessions, backups, the plan, the username claim and the profile, in that order', async () => {
    const order: string[] = [];
    mockDeleteAll.mockImplementation((async (source: Ref) => {
      order.push(source.path);
    }) as never);
    batch.commit.mockImplementation(async () => {
      order.push('plan');
    });
    mockDeleteDoc.mockImplementation((async (ref: Ref) => {
      order.push(ref.path);
    }) as never);

    await deleteAccountData('u1', { deleteSplits: false });

    expect(order).toEqual([
      'users/u1/sessions',
      'users/u1/planBackups',
      'users/u1/claims',
      'plan',
      'usernames/jane',
      'users/u1',
    ]);
    expect(batch.delete.mock.calls.map(([ref]) => (ref as Ref).path)).toEqual(
      ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'].map((d) => `users/u1/plan/${d}`),
    );
    expect(mockDeleteSplits).not.toHaveBeenCalled();
  });

  it('also deletes the splits the user published when asked', async () => {
    await deleteAccountData('u1', { deleteSplits: true });
    expect(mockDeleteSplits).toHaveBeenCalledWith('u1');
  });

  it('leaves a username claim that is not theirs alone', async () => {
    mockGetDoc.mockImplementation((async (ref: Ref) => {
      if (ref.path === 'users/u1')
        return { exists: () => true, data: () => ({ username: 'jane' }) };
      return { exists: () => true, data: () => ({ uid: 'someone-else' }) };
    }) as unknown as typeof getDoc);
    await deleteAccountData('u1', { deleteSplits: false });
    expect(mockDeleteDoc.mock.calls.map(([ref]) => (ref as Ref).path)).toEqual(['users/u1']);
  });

  it('can be run again after a failure: it just deletes what is left', async () => {
    mockDeleteAll.mockRejectedValueOnce(new Error('offline'));
    await expect(deleteAccountData('u1', { deleteSplits: true })).rejects.toThrow('offline');
    expect(mockDeleteDoc).not.toHaveBeenCalled();

    await deleteAccountData('u1', { deleteSplits: true });
    expect(mockDeleteDoc).toHaveBeenCalledWith({ path: 'users/u1' });
  });
});
