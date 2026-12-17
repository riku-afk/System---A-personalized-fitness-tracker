import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import ConnectScreen from '@/app/(tabs)/settings/connect';
import SettingsScreen from '@/app/(tabs)/settings/index';
import type { UserProfile } from '@/features/auth/types';
import { SETTINGS_CONNECT_HREF } from '@/lib/routes';
import { showError, showSuccess } from '@/lib/toast';
import { useAuthStore } from '@/store/auth';
import { useGuestStore, type GuestProfile } from '@/store/guest';

import { startConnect, resolveConflict, abandon, chooseUsername } from './connect';
import { GUEST_UID } from './guestUser';

const mockPush = jest.fn();
const mockBack = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: mockBack, replace: jest.fn() }),
  useNavigation: () => ({ getState: () => ({ index: 1 }) }),
  Link: () => null,
}));
jest.mock('@/lib/firebase', () => ({ auth: {}, db: {} }));
jest.mock('@/lib/toast', () => ({ showSuccess: jest.fn(), showError: jest.fn() }));
jest.mock('@/features/auth/api', () => ({
  getCurrentUser: jest.fn(),
  hasPasswordLogin: jest.fn(() => false),
  signOutUser: jest.fn(),
}));
jest.mock('@/features/settings/api', () => ({ updateSettings: jest.fn() }));
jest.mock('@/features/settings/notifications', () => ({
  requestReminderPermission: jest.fn(),
  syncReminders: jest.fn(),
}));
jest.mock('./connect', () => ({
  startConnect: jest.fn(),
  resolveConflict: jest.fn(),
  chooseUsername: jest.fn(),
  abandon: jest.fn(),
  describeGuest: jest.fn(() => ({ level: 2, workouts: 4, planDays: 3 })),
}));

const mockStart = jest.mocked(startConnect);
const mockResolve = jest.mocked(resolveConflict);
const mockUsername = jest.mocked(chooseUsername);
const mockAbandon = jest.mocked(abandon);

const guestProfile: GuestProfile = {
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
};

const asGuest = () =>
  useAuthStore.setState({
    user: { uid: GUEST_UID } as never,
    profile: {
      uid: GUEST_UID,
      username: 'pip',
      email: '',
      settings: guestProfile.settings,
    } as UserProfile,
  });

beforeEach(() => {
  jest.clearAllMocks();
  useGuestStore.getState().erase();
  useGuestStore.setState({ active: true, profile: guestProfile });
  asGuest();
  mockAbandon.mockResolvedValue(undefined);
});

describe('Settings entry points', () => {
  it('offers a guest to connect an account', async () => {
    await render(<SettingsScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Connect an account' }));
    expect(mockPush).toHaveBeenCalledWith(SETTINGS_CONNECT_HREF);
  });

  it('offers a signed-in user the guest data still on the phone', async () => {
    useAuthStore.setState({
      user: { uid: 'real' } as never,
      profile: {
        uid: 'real',
        username: 'jane',
        email: 'j@x.com',
        settings: guestProfile.settings,
      } as UserProfile,
    });
    await render(<SettingsScreen />);
    expect(screen.getByText('Workouts from guest mode are still on this phone')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Import guest data' }));
    expect(mockPush).toHaveBeenCalledWith(SETTINGS_CONNECT_HREF);
  });

  it('shows neither when there is no guest data and the user is signed in', async () => {
    useGuestStore.getState().erase();
    useAuthStore.setState({
      user: { uid: 'real' } as never,
      profile: {
        uid: 'real',
        username: 'jane',
        email: 'j@x.com',
        settings: guestProfile.settings,
      } as UserProfile,
    });
    await render(<SettingsScreen />);
    expect(screen.queryByText(/guest mode/i)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Connect an account' })).toBeNull();
  });
});

describe('ConnectScreen', () => {
  it('connects with Google and reports success', async () => {
    mockStart.mockResolvedValue({ status: 'done' });
    await render(<ConnectScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Continue with Google' }));
    await waitFor(() =>
      expect(mockStart).toHaveBeenCalledWith({ kind: 'google' }, expect.any(Function)),
    );
    await waitFor(() =>
      expect(showSuccess).toHaveBeenCalledWith('Account connected', expect.any(String)),
    );
    expect(mockBack).toHaveBeenCalled();
  });

  it('validates the email form before doing anything', async () => {
    await render(<ConnectScreen />);
    await fireEvent.changeText(screen.getByLabelText('Username'), '');
    await fireEvent.press(screen.getByRole('button', { name: 'Create account and move my data' }));
    expect(await screen.findByText('Enter your email')).toBeTruthy();
    expect(mockStart).not.toHaveBeenCalled();
  });

  it('creates an email account with the guest username prefilled', async () => {
    mockStart.mockResolvedValue({ status: 'done' });
    await render(<ConnectScreen />);
    expect(screen.getByLabelText('Username').props.value).toBe('pip');
    await fireEvent.changeText(screen.getByLabelText('Email'), 'jane@example.com');
    await fireEvent.changeText(screen.getByLabelText('Password'), 'pw12345678');
    await fireEvent.changeText(screen.getByLabelText('Confirm password'), 'pw12345678');
    await fireEvent.press(screen.getByRole('button', { name: 'Create account and move my data' }));
    await waitFor(() =>
      expect(mockStart).toHaveBeenCalledWith(
        { kind: 'create', email: 'jane@example.com', password: 'pw12345678', username: 'pip' },
        expect.any(Function),
      ),
    );
  });

  it('logs in to an existing account from the Log in tab', async () => {
    mockStart.mockResolvedValue({ status: 'done' });
    await render(<ConnectScreen />);
    await fireEvent.press(screen.getByRole('radio', { name: 'Log in' }));
    await fireEvent.changeText(screen.getByLabelText('Username or email'), 'jane');
    await fireEvent.changeText(screen.getByLabelText('Password'), 'pw12345678');
    await fireEvent.press(screen.getByRole('button', { name: 'Log in and move my data' }));
    await waitFor(() =>
      expect(mockStart).toHaveBeenCalledWith(
        { kind: 'login', identifier: 'jane', password: 'pw12345678' },
        expect.any(Function),
      ),
    );
  });

  it('lets the user choose when the account already has data', async () => {
    const user = { uid: 'real' } as never;
    const cloud = {
      profile: { level: 5, totals: { workouts: 40 } } as never,
      planDays: 4,
      hasSessions: true,
      hasData: true,
    };
    mockStart.mockResolvedValue({ status: 'conflict', user, cloud });
    mockResolve.mockResolvedValue({ status: 'done' });
    await render(<ConnectScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Continue with Google' }));

    expect(await screen.findByText('This account already has data')).toBeTruthy();
    expect(screen.getByText(/Level 5, 40 workouts, 4 plan days/)).toBeTruthy();
    expect(screen.getByText(/Level 2, 4 workouts, 3 plan days/)).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'Merge both (recommended)' }));
    await waitFor(() =>
      expect(mockResolve).toHaveBeenCalledWith(user, 'merge', cloud, expect.any(Function)),
    );
  });

  it('asks twice before throwing either side away', async () => {
    const user = { uid: 'real' } as never;
    const cloud = { profile: null, planDays: 0, hasSessions: true, hasData: true };
    mockStart.mockResolvedValue({ status: 'conflict', user, cloud });
    mockResolve.mockResolvedValue({ status: 'done' });
    await render(<ConnectScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Continue with Google' }));

    await fireEvent.press(await screen.findByRole('button', { name: "Keep this phone's data" }));
    expect(mockResolve).not.toHaveBeenCalled();
    await fireEvent.press(await screen.findByRole('button', { name: 'Replace account data' }));
    await waitFor(() =>
      expect(mockResolve).toHaveBeenCalledWith(user, 'phone', cloud, expect.any(Function)),
    );
  });

  it('cancelling the choice signs out of the account made here and keeps the guest', async () => {
    const cloud = { profile: null, planDays: 0, hasSessions: true, hasData: true };
    mockStart.mockResolvedValue({ status: 'conflict', user: { uid: 'real' } as never, cloud });
    await render(<ConnectScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Continue with Google' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(mockAbandon).toHaveBeenCalledWith(true));
    expect(useGuestStore.getState().profile).not.toBeNull();
  });

  it('asks for another username when the guest one is taken', async () => {
    const user = { uid: 'real' } as never;
    mockStart.mockResolvedValue({ status: 'username-taken', user });
    mockUsername.mockResolvedValue({ status: 'done' });
    await render(<ConnectScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Continue with Google' }));

    expect(await screen.findByText(/already taken/)).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Choose a username'), 'pip_two');
    await fireEvent.press(screen.getByRole('button', { name: 'Continue' }));
    await waitFor(() =>
      expect(mockUsername).toHaveBeenCalledWith(user, 'pip_two', expect.any(Function)),
    );
  });

  it('shows a friendly error and keeps the data when connecting fails', async () => {
    mockStart.mockRejectedValue({ code: 'auth/network-request-failed' });
    await render(<ConnectScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Continue with Google' }));
    await waitFor(() =>
      expect(showError).toHaveBeenCalledWith(
        'Could not connect',
        expect.stringContaining('No connection'),
      ),
    );
    expect(useGuestStore.getState().profile).not.toBeNull();
  });

  it('imports into the signed-in account when the user already has one', async () => {
    useAuthStore.setState({ user: { uid: 'real' } as never });
    mockStart.mockResolvedValue({ status: 'done' });
    await render(<ConnectScreen />);
    expect(screen.queryByRole('button', { name: 'Continue with Google' })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Import to this account' }));
    await waitFor(() =>
      expect(mockStart).toHaveBeenCalledWith({ kind: 'current' }, expect.any(Function)),
    );
  });

  it('says so when there is no guest data', async () => {
    useGuestStore.getState().erase();
    await render(<ConnectScreen />);
    expect(screen.getByText('Nothing to connect')).toBeTruthy();
  });
});
