import {
  createEmailAccount,
  getCurrentUser,
  isUsernameAvailable,
  signInWithGoogle,
  signInWithIdentifier,
  signOutUser,
} from '@/features/auth/api';
import { AppAuthError } from '@/features/auth/errors';
import { useOutboxStore } from '@/features/sync/outbox';
import { finishedWorkout } from '@/features/sync/testUtils';
import { useAvatarStore } from '@/store/avatar';
import { useGuestStore, type GuestProfile } from '@/store/guest';
import { useSessionStore } from '@/store/session';

import {
  createImportedProfile,
  importGuestData,
  inspectAccount,
  wipeAccountProgress,
  type CloudSummary,
} from './api';
import { chooseUsername, resolveConflict, startConnect } from './connect';
import { GUEST_UID } from './guestUser';

jest.mock('@/lib/firebase', () => ({ auth: {}, db: {} }));
jest.mock('@/features/auth/api', () => ({
  createEmailAccount: jest.fn(),
  getCurrentUser: jest.fn(),
  isUsernameAvailable: jest.fn(),
  signInWithGoogle: jest.fn(),
  signInWithIdentifier: jest.fn(),
  signOutUser: jest.fn(),
}));
jest.mock('./api', () => ({
  createImportedProfile: jest.fn(),
  importGuestData: jest.fn(),
  inspectAccount: jest.fn(),
  wipeAccountProgress: jest.fn(),
}));

const mockGoogle = jest.mocked(signInWithGoogle);
const mockLogin = jest.mocked(signInWithIdentifier);
const mockCreateAccount = jest.mocked(createEmailAccount);
const mockCurrent = jest.mocked(getCurrentUser);
const mockAvailable = jest.mocked(isUsernameAvailable);
const mockSignOut = jest.mocked(signOutUser);
const mockInspect = jest.mocked(inspectAccount);
const mockImport = jest.mocked(importGuestData);
const mockCreateProfile = jest.mocked(createImportedProfile);
const mockWipe = jest.mocked(wipeAccountProgress);

const user = { uid: 'real', email: 'a@b.com' } as never;
const progress = jest.fn();

const profile: GuestProfile = {
  username: 'pip',
  sex: 'male',
  birthday: '1995-04-02T00:00:00.000Z',
  createdAt: 1,
  coins: 0,
  lastRewardDay: 0,
  pet: null,
  xp: 150,
  level: 1,
  streak: { current: 0, best: 0, lastWorkoutDate: null },
  totals: { workouts: 1, sets: 1, volume: 1, seconds: 1 },
  achievements: {},
  settings: { theme: 'dark', notifications: false, reminderTime: '18:00', restSeconds: 90 },
};

const cloudWith = (over: Partial<CloudSummary> = {}): CloudSummary => ({
  profile: {
    uid: 'real',
    username: 'cloud',
    sex: 'female',
    birthday: new Date('1990-01-01'),
  } as never,
  planDays: 2,
  hasSessions: true,
  hasData: true,
  ...over,
});

beforeEach(() => {
  jest.clearAllMocks();
  useGuestStore.getState().erase();
  useGuestStore.setState({ active: true, profile });
  useSessionStore.setState({ session: null });
  useOutboxStore.setState({ jobs: [] });
  useAvatarStore.setState({ byUid: { [GUEST_UID]: 'laurel' }, pending: null });
  mockCurrent.mockReturnValue(user);
  mockAvailable.mockResolvedValue(true);
  mockCreateAccount.mockResolvedValue(user);
  mockGoogle.mockResolvedValue('signed-in');
  mockLogin.mockResolvedValue(undefined);
  mockSignOut.mockResolvedValue(undefined);
  mockInspect.mockResolvedValue({ profile: null, planDays: 0, hasSessions: false, hasData: false });
  mockImport.mockResolvedValue(undefined);
  mockCreateProfile.mockResolvedValue(undefined);
  mockWipe.mockResolvedValue(undefined);
});

describe('connecting a guest to a brand new account', () => {
  it('creates the profile from the guest, moves the data, then forgets the guest', async () => {
    const step = await startConnect({ kind: 'google' }, progress);

    expect(step).toEqual({ status: 'done' });
    expect(mockCreateProfile).toHaveBeenCalledWith(user, profile, 'pip');
    expect(mockImport).toHaveBeenCalledWith('real', expect.anything(), 'replace', progress);
    expect(useGuestStore.getState().profile).toBeNull();
    expect(useGuestStore.getState().active).toBe(false);
    expect(useGuestStore.getState().upgrading).toBe(false);
  });

  it('holds the guest in place while the sign-in and upload run', async () => {
    let during = false;
    mockImport.mockImplementation(async () => {
      during = useGuestStore.getState().upgrading;
    });
    await startConnect({ kind: 'google' }, progress);
    expect(during).toBe(true);
  });

  it('hands the picture, the workout in progress and queued workouts to the account', async () => {
    const running = finishedWorkout(GUEST_UID, 1_000);
    useSessionStore.setState({ session: running });
    const queued = finishedWorkout(GUEST_UID, 2_000);
    useOutboxStore
      .getState()
      .enqueue({ id: queued.id, uid: GUEST_UID, session: queued, finishedAt: 3_000 });

    await startConnect({ kind: 'google' }, progress);

    expect(useAvatarStore.getState().byUid).toEqual({ real: 'laurel' });
    expect(useSessionStore.getState().session?.uid).toBe('real');
    expect(useOutboxStore.getState().jobs.map((j) => j.uid)).toEqual(['real']);
  });

  it('does not queue a guest workout that was already uploaded', async () => {
    const done = finishedWorkout(GUEST_UID, 2_000);
    useOutboxStore
      .getState()
      .enqueue({ id: done.id, uid: GUEST_UID, session: done, finishedAt: 3_000 });
    useGuestStore.setState({
      sessions: [{ id: done.id, startedAt: 2_000, endedAt: 3_000 } as never],
    });

    await startConnect({ kind: 'google' }, progress);
    expect(useOutboxStore.getState().jobs).toEqual([]);
  });

  it('stops quietly when the Google dialog is cancelled', async () => {
    mockGoogle.mockResolvedValue('cancelled');
    expect(await startConnect({ kind: 'google' }, progress)).toEqual({ status: 'cancelled' });
    expect(useGuestStore.getState().profile).not.toBeNull();
    expect(useGuestStore.getState().upgrading).toBe(false);
    expect(mockCreateProfile).not.toHaveBeenCalled();
  });

  it('asks for another username when the guest one belongs to someone else', async () => {
    mockCreateProfile.mockRejectedValue(new AppAuthError('username-taken'));
    const step = await startConnect({ kind: 'google' }, progress);
    expect(step).toEqual({ status: 'username-taken', user });
    expect(useGuestStore.getState().upgrading).toBe(true);

    mockCreateProfile.mockResolvedValue(undefined);
    expect(await chooseUsername(user, 'Pip_2', progress)).toEqual({ status: 'done' });
    expect(mockCreateProfile).toHaveBeenLastCalledWith(user, profile, 'pip_2');
  });

  it('checks the username before an email account exists, so a taken one leaves nothing behind', async () => {
    mockAvailable.mockResolvedValue(false);
    await expect(
      startConnect(
        { kind: 'create', email: 'a@b.com', password: 'pw12345678', username: 'taken' },
        progress,
      ),
    ).rejects.toMatchObject({ code: 'username-taken' });
    expect(mockCreateAccount).not.toHaveBeenCalled();
    expect(useGuestStore.getState().profile).not.toBeNull();
    expect(useGuestStore.getState().upgrading).toBe(false);
  });

  it('creates an email account using the chosen username', async () => {
    const step = await startConnect(
      { kind: 'create', email: 'a@b.com', password: 'pw12345678', username: 'New_Name' },
      progress,
    );
    expect(step).toEqual({ status: 'done' });
    expect(mockCreateAccount).toHaveBeenCalledWith('a@b.com', 'pw12345678');
    expect(mockCreateProfile).toHaveBeenCalledWith(
      user,
      expect.objectContaining({ username: 'new_name' }),
      'new_name',
    );
  });
});

describe('connecting to an account that already has data', () => {
  beforeEach(() => {
    mockInspect.mockResolvedValue(cloudWith());
  });

  it('asks what to do instead of touching anything', async () => {
    const step = await startConnect(
      { kind: 'login', identifier: 'cloud', password: 'pw' },
      progress,
    );
    expect(step).toMatchObject({ status: 'conflict', user });
    expect(mockImport).not.toHaveBeenCalled();
    expect(mockWipe).not.toHaveBeenCalled();
    expect(useGuestStore.getState().profile).not.toBeNull();
  });

  it('merges: nothing is deleted and the phone data goes in', async () => {
    const cloud = cloudWith();
    expect(await resolveConflict(user, 'merge', cloud, progress)).toEqual({ status: 'done' });
    expect(mockImport).toHaveBeenCalledWith('real', expect.anything(), 'merge', progress);
    expect(mockWipe).not.toHaveBeenCalled();
    expect(useGuestStore.getState().profile).toBeNull();
  });

  it('keeps the account: the phone data is dropped without uploading anything', async () => {
    expect(await resolveConflict(user, 'account', cloudWith(), progress)).toEqual({
      status: 'done',
    });
    expect(mockImport).not.toHaveBeenCalled();
    expect(mockWipe).not.toHaveBeenCalled();
    expect(useGuestStore.getState().profile).toBeNull();
  });

  it('keeps the phone: wipes the account, keeps its name, then uploads the phone data', async () => {
    expect(await resolveConflict(user, 'phone', cloudWith(), progress)).toEqual({ status: 'done' });
    expect(mockWipe).toHaveBeenCalledWith('real');
    expect(mockCreateProfile).toHaveBeenCalledWith(user, profile, 'cloud', {
      sex: 'female',
      birthday: new Date('1990-01-01'),
    });
    expect(mockImport).toHaveBeenCalledWith('real', expect.anything(), 'replace', progress);
    expect(mockWipe.mock.invocationCallOrder[0]).toBeLessThan(
      mockImport.mock.invocationCallOrder[0],
    );
  });

  it('fills an account that has a profile but nothing in it, without asking', async () => {
    mockInspect.mockResolvedValue(cloudWith({ hasData: false, planDays: 0, hasSessions: false }));
    expect(await startConnect({ kind: 'google' }, progress)).toEqual({ status: 'done' });
    expect(mockImport).toHaveBeenCalledWith('real', expect.anything(), 'merge', progress);
  });
});

describe('when something goes wrong', () => {
  it('keeps all guest data, signs out of an account it signed in to, and rethrows', async () => {
    mockImport.mockRejectedValue(new Error('offline'));
    await expect(startConnect({ kind: 'google' }, progress)).rejects.toThrow('offline');
    expect(mockSignOut).toHaveBeenCalled();
    expect(useGuestStore.getState().profile).toEqual(profile);
    expect(useGuestStore.getState().upgrading).toBe(false);
  });

  it('does not sign out an account that was already signed in', async () => {
    mockImport.mockRejectedValue(new Error('offline'));
    mockInspect.mockResolvedValue(cloudWith({ hasData: false }));
    await expect(startConnect({ kind: 'current' }, progress)).rejects.toThrow('offline');
    expect(mockSignOut).not.toHaveBeenCalled();
    expect(useGuestStore.getState().profile).toEqual(profile);
  });

  it('imports into an account that is already signed in without switching the shown user', async () => {
    mockInspect.mockResolvedValue(cloudWith());
    const step = await startConnect({ kind: 'current' }, progress);
    expect(step).toMatchObject({ status: 'conflict' });
    expect(useGuestStore.getState().upgrading).toBe(false);
    expect(mockGoogle).not.toHaveBeenCalled();
  });
});
