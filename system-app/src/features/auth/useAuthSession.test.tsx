import { act, renderHook } from '@testing-library/react-native';

import { GUEST_UID } from '@/features/guest/guestUser';
import { deriveAuthStatus, useAuthStore } from '@/store/auth';
import { useGuestStore } from '@/store/guest';

import { subscribeToAuth } from './api';
import { useAuthSession } from './useAuthSession';

jest.mock('./api', () => ({
  subscribeToAuth: jest.fn(),
  // Real guest profile streaming; no Firebase user in these tests.
  subscribeToProfile: jest.fn((_uid: string, onProfile: (profile: unknown) => void) =>
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- a mock factory cannot use imports
    require('@/features/guest/localApi').subscribeToGuestProfile(onProfile),
  ),
}));

const mockSubscribe = jest.mocked(subscribeToAuth);

const status = () => deriveAuthStatus(useAuthStore.getState());

beforeEach(async () => {
  useGuestStore.getState().erase();
  await useGuestStore.persist.rehydrate();
  useAuthStore.setState({
    initialized: false,
    user: null,
    profile: null,
    profileLoaded: false,
    error: null,
  });
  mockSubscribe.mockImplementation((callback) => {
    callback(null);
    return () => undefined;
  });
});

describe('useAuthSession with the guest account', () => {
  it('stays signed out until the user chooses to continue as a guest', async () => {
    await renderHook(() => useAuthSession());
    expect(status()).toBe('signedOut');
  });

  it('sends a new guest to profile setup, then straight in', async () => {
    await renderHook(() => useAuthSession());
    await act(async () => useGuestStore.getState().start());
    expect(useAuthStore.getState().user?.uid).toBe(GUEST_UID);
    expect(status()).toBe('needsProfile');

    await act(async () =>
      useGuestStore.getState().setProfile({
        username: 'pip',
        sex: 'male',
        birthday: '1995-04-02T00:00:00.000Z',
        createdAt: 1,
        coins: 0,
        lastRewardDay: 0,
        pet: null,
        xp: 0,
        level: 1,
        streak: { current: 0, best: 0, lastWorkoutDate: null },
        totals: { workouts: 0, sets: 0, volume: 0, seconds: 0 },
        achievements: {},
        settings: { theme: 'system', notifications: false, reminderTime: '18:00', restSeconds: 90 },
      }),
    );
    expect(status()).toBe('ready');
    expect(useAuthStore.getState().profile?.username).toBe('pip');
  });

  it('resumes a guest straight away after the app restarts', async () => {
    useGuestStore.setState({
      active: true,
      profile: {
        username: 'pip',
        sex: 'male',
        birthday: '1995-04-02T00:00:00.000Z',
        createdAt: 1,
        coins: 0,
        lastRewardDay: 0,
        pet: null,
        xp: 50,
        level: 1,
        streak: { current: 0, best: 0, lastWorkoutDate: null },
        totals: { workouts: 1, sets: 1, volume: 1, seconds: 1 },
        achievements: {},
        settings: { theme: 'system', notifications: false, reminderTime: '18:00', restSeconds: 90 },
      },
    });
    await renderHook(() => useAuthSession());
    expect(status()).toBe('ready');
    expect(useAuthStore.getState().profile?.xp).toBe(50);
  });

  it('goes back to signed out when the guest data is erased', async () => {
    useGuestStore.setState({ active: true });
    await renderHook(() => useAuthSession());
    expect(status()).toBe('needsProfile');
    await act(async () => useGuestStore.getState().erase());
    expect(status()).toBe('signedOut');
    expect(useAuthStore.getState().user).toBeNull();
  });

  it('lets a real sign-in take over from a guest who has not set up a profile', async () => {
    useGuestStore.setState({ active: true });
    mockSubscribe.mockImplementation((callback) => {
      callback({ uid: 'real' } as never);
      return () => undefined;
    });
    await renderHook(() => useAuthSession());
    expect(useAuthStore.getState().user?.uid).toBe('real');
  });

  it('keeps showing the guest while an account is being connected, then switches over', async () => {
    useGuestStore.setState({ active: true, upgrading: true });
    mockSubscribe.mockImplementation((callback) => {
      callback({ uid: 'real' } as never);
      return () => undefined;
    });
    await renderHook(() => useAuthSession());
    expect(useAuthStore.getState().user?.uid).toBe(GUEST_UID);

    await act(async () => {
      useGuestStore.getState().erase();
    });
    expect(useAuthStore.getState().user?.uid).toBe('real');
  });
});
