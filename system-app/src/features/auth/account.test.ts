import {
  deleteUser,
  reauthenticateWithCredential,
  updatePassword,
  type User,
} from '@firebase/auth';
import { GoogleSignin } from '@react-native-google-signin/google-signin';

import { auth } from '@/lib/firebase';

import {
  changePassword,
  deleteAuthAccount,
  hasPasswordLogin,
  reauthenticateWithGoogle,
  reauthenticateWithPassword,
} from './api';

jest.mock('@/lib/firebase', () => ({ auth: { currentUser: null }, db: {} }));
jest.mock('@/lib/env', () => ({ googleClientIds: { web: 'web-client', android: '', ios: '' } }));
jest.mock('@react-native-google-signin/google-signin', () => ({
  GoogleSignin: {
    configure: jest.fn(),
    hasPlayServices: jest.fn(),
    signIn: jest.fn(),
    signOut: jest.fn(),
  },
}));
jest.mock('@firebase/auth', () => ({
  deleteUser: jest.fn(),
  reauthenticateWithCredential: jest.fn(),
  updatePassword: jest.fn(),
  signInWithCredential: jest.fn(),
  signInWithEmailAndPassword: jest.fn(),
  createUserWithEmailAndPassword: jest.fn(),
  signOut: jest.fn(),
  sendPasswordResetEmail: jest.fn(),
  onAuthStateChanged: jest.fn(),
  EmailAuthProvider: { credential: jest.fn((email: string, pw: string) => ({ email, pw })) },
  GoogleAuthProvider: { credential: jest.fn((token: string) => ({ token })) },
}));
jest.mock('firebase/firestore', () => ({}));

const mockReauth = jest.mocked(reauthenticateWithCredential);
const mockUpdatePassword = jest.mocked(updatePassword);
const mockDeleteUser = jest.mocked(deleteUser);
const mockSignIn = jest.mocked(GoogleSignin.signIn);

const passwordUser = {
  uid: 'u1',
  email: 'jane@example.com',
  providerData: [{ providerId: 'password' }],
} as unknown as User;
const googleUser = {
  uid: 'u2',
  email: 'g@example.com',
  providerData: [{ providerId: 'google.com' }],
} as unknown as User;

const setCurrentUser = (user: User | null) => {
  (auth as unknown as { currentUser: User | null }).currentUser = user;
};

beforeEach(() => {
  jest.clearAllMocks();
  // clearAllMocks keeps queued results, so earlier rejections would leak into later tests.
  for (const mock of [mockReauth, mockUpdatePassword, mockDeleteUser, mockSignIn]) mock.mockReset();
  setCurrentUser(null);
});

describe('hasPasswordLogin', () => {
  it('is true only for accounts with an email/password provider', () => {
    expect(hasPasswordLogin(passwordUser)).toBe(true);
    expect(hasPasswordLogin(googleUser)).toBe(false);
    expect(hasPasswordLogin(null)).toBe(false);
  });
});

describe('reauthenticateWithPassword', () => {
  it('re-authenticates with the account email and the typed password', async () => {
    await reauthenticateWithPassword(passwordUser, 'secret1');
    expect(mockReauth).toHaveBeenCalledWith(passwordUser, {
      email: 'jane@example.com',
      pw: 'secret1',
    });
  });

  it.each(['auth/wrong-password', 'auth/invalid-credential'])(
    'turns %s into a clear wrong-password error',
    async (code) => {
      mockReauth.mockRejectedValue({ code });
      await expect(reauthenticateWithPassword(passwordUser, 'nope')).rejects.toMatchObject({
        code: 'wrong-password',
      });
    },
  );

  it('passes other errors through unchanged', async () => {
    const failure = { code: 'auth/network-request-failed' };
    mockReauth.mockRejectedValue(failure);
    await expect(reauthenticateWithPassword(passwordUser, 'x')).rejects.toBe(failure);
  });
});

describe('changePassword', () => {
  it('checks the current password first, then sets the new one', async () => {
    setCurrentUser(passwordUser);
    await changePassword('old-pass1', 'new-pass2');
    expect(mockReauth).toHaveBeenCalledTimes(1);
    expect(mockUpdatePassword).toHaveBeenCalledWith(passwordUser, 'new-pass2');
    expect(mockReauth.mock.invocationCallOrder[0]).toBeLessThan(
      mockUpdatePassword.mock.invocationCallOrder[0],
    );
  });

  it('does not change anything when the current password is wrong', async () => {
    setCurrentUser(passwordUser);
    mockReauth.mockRejectedValue({ code: 'auth/wrong-password' });
    await expect(changePassword('bad', 'new-pass2')).rejects.toMatchObject({
      code: 'wrong-password',
    });
    expect(mockUpdatePassword).not.toHaveBeenCalled();
  });

  it('refuses for Google-only accounts and when signed out', async () => {
    setCurrentUser(googleUser);
    await expect(changePassword('a', 'b')).rejects.toMatchObject({ code: 'no-password-login' });
    setCurrentUser(null);
    await expect(changePassword('a', 'b')).rejects.toMatchObject({ code: 'no-password-login' });
    expect(mockUpdatePassword).not.toHaveBeenCalled();
  });
});

describe('reauthenticateWithGoogle', () => {
  it('re-authenticates with the Google token', async () => {
    mockSignIn.mockResolvedValue({ type: 'success', data: { idToken: 'tok' } } as never);
    await reauthenticateWithGoogle(googleUser);
    expect(mockReauth).toHaveBeenCalledWith(googleUser, { token: 'tok' });
  });

  it('reports a cancelled prompt', async () => {
    mockSignIn.mockResolvedValue({ type: 'cancelled' } as never);
    await expect(reauthenticateWithGoogle(googleUser)).rejects.toMatchObject({
      code: 'google-cancelled',
    });
    expect(mockReauth).not.toHaveBeenCalled();
  });

  it('reports a missing token', async () => {
    mockSignIn.mockResolvedValue({ type: 'success', data: { idToken: null } } as never);
    await expect(reauthenticateWithGoogle(googleUser)).rejects.toMatchObject({
      code: 'google-no-token',
    });
  });
});

describe('deleteAuthAccount', () => {
  it('deletes the signed-in user', async () => {
    setCurrentUser(passwordUser);
    await deleteAuthAccount();
    expect(mockDeleteUser).toHaveBeenCalledWith(passwordUser);
  });

  it('does nothing when signed out', async () => {
    await deleteAuthAccount();
    expect(mockDeleteUser).not.toHaveBeenCalled();
  });
});
