import type { User } from '@firebase/auth';

import type { UserProfile } from '@/features/auth/types';

import { deriveAuthStatus } from './auth';

const user = { uid: 'u1' } as User;
const profile = (over: Partial<UserProfile> = {}) =>
  ({ profileComplete: true, ...over }) as UserProfile;

const base = {
  initialized: true,
  user: null,
  profile: null,
  profileLoaded: false,
  registering: false,
  error: null,
};

describe('deriveAuthStatus (auth gate)', () => {
  it('waits for Firebase before deciding', () => {
    expect(deriveAuthStatus({ ...base, initialized: false })).toBe('loading');
  });

  it('sends signed-out users to the auth screens', () => {
    expect(deriveAuthStatus(base)).toBe('signedOut');
  });

  it('waits for the profile snapshot before deciding', () => {
    expect(deriveAuthStatus({ ...base, user })).toBe('loading');
  });

  it('sends users without a profile to setup', () => {
    expect(deriveAuthStatus({ ...base, user, profileLoaded: true })).toBe('needsProfile');
  });

  it('sends users with an incomplete profile to setup', () => {
    const incomplete = profile({ profileComplete: false });
    expect(deriveAuthStatus({ ...base, user, profile: incomplete, profileLoaded: true })).toBe(
      'needsProfile',
    );
  });

  it('sends users with a complete profile to the app', () => {
    expect(deriveAuthStatus({ ...base, user, profile: profile(), profileLoaded: true })).toBe(
      'ready',
    );
  });

  it('keeps a half-registered account on the register screen', () => {
    expect(deriveAuthStatus({ ...base, user, registering: true, profileLoaded: true })).toBe(
      'signedOut',
    );
  });

  it('moves on to the app once the profile exists, even while registering', () => {
    expect(
      deriveAuthStatus({
        ...base,
        user,
        registering: true,
        profile: profile(),
        profileLoaded: true,
      }),
    ).toBe('ready');
  });

  it('reports profile load errors', () => {
    expect(deriveAuthStatus({ ...base, user, error: 'offline' })).toBe('error');
  });

  it('stays in the app while the account is being deleted, even though the profile is gone', () => {
    const deleting = { ...base, user, profile: null, profileLoaded: true, deletingAccount: true };
    expect(deriveAuthStatus(deleting)).toBe('ready');
  });

  it('goes back to normal once deletion is over', () => {
    const done = { ...base, user, profile: null, profileLoaded: true, deletingAccount: false };
    expect(deriveAuthStatus(done)).toBe('needsProfile');
  });

  it('signs out when the account itself is gone, deletion flag or not', () => {
    expect(deriveAuthStatus({ ...base, user: null, deletingAccount: true })).toBe('signedOut');
  });
});
