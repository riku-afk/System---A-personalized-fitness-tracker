import { AppAuthError, authErrorMessage } from './errors';

describe('authErrorMessage', () => {
  it('gives wrong password and unknown user the same message', () => {
    expect(authErrorMessage({ code: 'auth/wrong-password' })).toBe(
      authErrorMessage({ code: 'auth/user-not-found' }),
    );
    expect(authErrorMessage(new AppAuthError('invalid-credentials'))).toBe(
      authErrorMessage({ code: 'auth/invalid-credential' }),
    );
  });

  it('explains a taken username', () => {
    expect(authErrorMessage(new AppAuthError('username-taken'))).toMatch(/already taken/i);
  });

  it('explains network problems', () => {
    expect(authErrorMessage({ code: 'auth/network-request-failed' })).toMatch(/connection/i);
  });

  it('falls back for unknown errors', () => {
    expect(authErrorMessage({ code: 'auth/weird' })).toMatch(/something went wrong/i);
    expect(authErrorMessage(new Error('boom'))).toMatch(/something went wrong/i);
    expect(authErrorMessage(undefined)).toMatch(/something went wrong/i);
  });
});
