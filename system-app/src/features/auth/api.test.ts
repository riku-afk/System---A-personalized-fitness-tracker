import { signInWithEmailAndPassword, createUserWithEmailAndPassword } from '@firebase/auth';
import { getDoc, runTransaction } from 'firebase/firestore';

import { AppAuthError } from './errors';
import { createProfile, registerWithEmail, signInWithIdentifier } from './api';

jest.mock('@/lib/firebase', () => ({ auth: { name: 'auth' }, db: { name: 'db' } }));
jest.mock('@/lib/env', () => ({ googleClientIds: { web: '', android: '', ios: '' } }));
jest.mock('@react-native-google-signin/google-signin', () => ({
  GoogleSignin: {
    configure: jest.fn(),
    hasPlayServices: jest.fn(),
    signIn: jest.fn(),
    signOut: jest.fn(),
  },
}));
jest.mock('@firebase/auth', () => ({
  createUserWithEmailAndPassword: jest.fn(),
  signInWithEmailAndPassword: jest.fn(),
  signInWithCredential: jest.fn(),
  signOut: jest.fn(),
  sendPasswordResetEmail: jest.fn(),
  onAuthStateChanged: jest.fn(),
  GoogleAuthProvider: { credential: jest.fn() },
}));
jest.mock('firebase/firestore', () => ({
  doc: jest.fn((_db: unknown, collection: string, id: string) => ({ path: `${collection}/${id}` })),
  getDoc: jest.fn(),
  onSnapshot: jest.fn(),
  runTransaction: jest.fn(),
  serverTimestamp: jest.fn(() => 'SERVER_TS'),
  Timestamp: { fromDate: jest.fn((d: Date) => ({ toDate: () => d })) },
}));

const mockGetDoc = jest.mocked(getDoc);
const mockSignIn = jest.mocked(signInWithEmailAndPassword);
const mockCreateUser = jest.mocked(createUserWithEmailAndPassword);
const mockRunTransaction = jest.mocked(runTransaction);

const snapshot = (data: Record<string, unknown> | null) =>
  ({ exists: () => data !== null, data: () => data }) as unknown as Awaited<
    ReturnType<typeof getDoc>
  >;

beforeEach(() => {
  jest.clearAllMocks();
});

describe('signInWithIdentifier', () => {
  it('signs in directly with an email', async () => {
    await signInWithIdentifier(' jane@example.com ', 'pw');
    expect(mockGetDoc).not.toHaveBeenCalled();
    expect(mockSignIn).toHaveBeenCalledWith(expect.anything(), 'jane@example.com', 'pw');
  });

  it('resolves a username to its email first', async () => {
    mockGetDoc.mockResolvedValue(snapshot({ uid: 'u1', email: 'jane@example.com' }));
    await signInWithIdentifier('Jane_Doe', 'pw');
    expect(mockGetDoc).toHaveBeenCalledWith({ path: 'usernames/jane_doe' });
    expect(mockSignIn).toHaveBeenCalledWith(expect.anything(), 'jane@example.com', 'pw');
  });

  it('fails like a wrong password for an unknown username', async () => {
    mockGetDoc.mockResolvedValue(snapshot(null));
    await expect(signInWithIdentifier('ghost', 'pw')).rejects.toMatchObject({
      code: 'invalid-credentials',
    });
    expect(mockSignIn).not.toHaveBeenCalled();
  });
});

describe('createProfile', () => {
  const user = { uid: 'u1', email: 'Jane@Example.com' } as Parameters<typeof createProfile>[0];
  const input = { username: 'Jane', sex: 'female' as const, birthday: new Date(1995, 5, 15) };

  function runWith(existing: Record<string, unknown> | null) {
    const tx = { get: jest.fn().mockResolvedValue(snapshot(existing)), set: jest.fn() };
    mockRunTransaction.mockImplementation(async (_db, fn) => fn(tx as never));
    return tx;
  }

  it('claims the username and writes the profile in one transaction', async () => {
    const tx = runWith(null);
    await createProfile(user, input);

    expect(tx.set).toHaveBeenCalledTimes(2);
    expect(tx.set).toHaveBeenCalledWith(
      { path: 'usernames/jane' },
      { uid: 'u1', email: 'jane@example.com' },
    );
    expect(tx.set).toHaveBeenCalledWith(
      { path: 'users/u1' },
      expect.objectContaining({
        username: 'jane',
        email: 'jane@example.com',
        profileComplete: true,
        xp: 0,
        level: 1,
        createdAt: 'SERVER_TS',
      }),
    );
  });

  it('throws username-taken when someone else owns the name', async () => {
    const tx = runWith({ uid: 'other', email: 'o@example.com' });
    await expect(createProfile(user, input)).rejects.toMatchObject({ code: 'username-taken' });
    expect(tx.set).not.toHaveBeenCalled();
  });

  it('allows retrying with a username the same user already claimed', async () => {
    const tx = runWith({ uid: 'u1', email: 'jane@example.com' });
    await createProfile(user, input);
    expect(tx.set).toHaveBeenCalledTimes(1);
    expect(tx.set).toHaveBeenCalledWith({ path: 'users/u1' }, expect.anything());
  });

  it('rejects invalid input before touching Firestore', async () => {
    await expect(createProfile(user, { ...input, username: 'x' })).rejects.toThrow();
    expect(mockRunTransaction).not.toHaveBeenCalled();
  });

  it('requires an email on the account', async () => {
    await expect(createProfile({ uid: 'u1', email: null } as never, input)).rejects.toBeInstanceOf(
      AppAuthError,
    );
  });
});

describe('registerWithEmail', () => {
  const values = {
    email: 'jane@example.com',
    username: 'jane',
    password: 'passw0rdok',
    confirmPassword: 'passw0rdok',
    sex: 'female' as const,
    birthday: new Date(1995, 5, 15),
    acceptedTerms: true,
  };

  it('does not create an auth account when the username is taken', async () => {
    mockGetDoc.mockResolvedValue(snapshot({ uid: 'other', email: 'o@example.com' }));
    await expect(registerWithEmail(values)).rejects.toMatchObject({ code: 'username-taken' });
    expect(mockCreateUser).not.toHaveBeenCalled();
  });

  it('creates the account, then the profile', async () => {
    mockGetDoc.mockResolvedValue(snapshot(null));
    mockCreateUser.mockResolvedValue({ user: { uid: 'u1', email: 'jane@example.com' } } as never);
    const tx = { get: jest.fn().mockResolvedValue(snapshot(null)), set: jest.fn() };
    mockRunTransaction.mockImplementation(async (_db, fn) => fn(tx as never));

    await registerWithEmail(values);

    expect(mockCreateUser).toHaveBeenCalledWith(
      expect.anything(),
      'jane@example.com',
      'passw0rdok',
    );
    expect(tx.set).toHaveBeenCalledTimes(2);
  });
});
