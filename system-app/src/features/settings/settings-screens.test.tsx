import { useAvatarStore } from '@/store/avatar';
import { fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react-native';
import { Appearance, Platform } from 'react-native';

import ChangePasswordScreen from '@/app/(tabs)/settings/password';
import EditProfileScreen from '@/app/(tabs)/settings/profile';
import SettingsScreen from '@/app/(tabs)/settings/index';
import {
  changePassword,
  deleteAuthAccount,
  getCurrentUser,
  hasPasswordLogin,
  reauthenticateWithGoogle,
  reauthenticateWithPassword,
  signOutUser,
} from '@/features/auth/api';
import type { UserProfile } from '@/features/auth/types';
import { GUEST_UID } from '@/features/guest/guestUser';
import { updatePetMeta } from '@/features/pet/api';
import { newPet } from '@/features/pet/pet';
import { emptyWeekPlan } from '@/features/plan/anatomy';
import { deleteAccountData, updateProfile, updateSettings } from '@/features/settings/api';
import { requestReminderPermission, syncReminders } from '@/features/settings/notifications';
import { useReminderSync } from '@/features/settings/useReminderSync';
import { useThemeSync } from '@/features/settings/useThemeSync';
import type { PlanDay } from '@/lib/schemas';
import { SETTINGS_PASSWORD_HREF, SETTINGS_PROFILE_HREF, TERMS_HREF } from '@/lib/routes';
import { showError, showSuccess } from '@/lib/toast';
import { useAuthStore } from '@/store/auth';
import { useGuestStore } from '@/store/guest';
import { usePlanStore } from '@/store/plan';
import { playSfx } from '@/features/sound/sfx';
import { liveNotificationSupported } from '@/features/sessions/liveNotification/live';
import { useLiveNotificationStore } from '@/store/liveNotification';
import { usePetMotionStore } from '@/store/petMotion';
import { useSoundStore } from '@/store/sound';
import { useThemeStore } from '@/store/theme';
import { useVotesStore } from '@/store/votes';

jest.mock('@/features/sessions/liveNotification/live', () => ({
  liveNotificationSupported: jest.fn(() => false),
}));

const mockPush = jest.fn();
const mockBack = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: mockBack, replace: jest.fn() }),
  useNavigation: () => ({ getState: () => ({ index: 1 }) }),
  Link: () => null,
}));
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('@/lib/firebase', () => ({ auth: {}, db: {} }));
jest.mock('@/lib/toast', () => ({ showSuccess: jest.fn(), showError: jest.fn() }));
jest.mock('@/features/auth/api', () => ({
  changePassword: jest.fn(),
  deleteAuthAccount: jest.fn(),
  getCurrentUser: jest.fn(),
  hasPasswordLogin: jest.fn(),
  reauthenticateWithGoogle: jest.fn(),
  reauthenticateWithPassword: jest.fn(),
  signOutUser: jest.fn(),
}));
jest.mock('@/features/pet/api', () => ({ updatePetMeta: jest.fn() }));
jest.mock('@/features/settings/api', () => ({
  deleteAccountData: jest.fn(),
  updateProfile: jest.fn(),
  updateSettings: jest.fn(),
}));
jest.mock('@/features/settings/notifications', () => ({
  requestReminderPermission: jest.fn(),
  syncReminders: jest.fn(),
}));

jest.mock('@/features/sound/sfx', () => ({ playSfx: jest.fn() }));

const mockGetUser = jest.mocked(getCurrentUser);
const mockHasPassword = jest.mocked(hasPasswordLogin);
const mockSignOut = jest.mocked(signOutUser);
const mockChangePassword = jest.mocked(changePassword);
const mockReauthPassword = jest.mocked(reauthenticateWithPassword);
const mockReauthGoogle = jest.mocked(reauthenticateWithGoogle);
const mockDeleteAuth = jest.mocked(deleteAuthAccount);
const mockDeleteData = jest.mocked(deleteAccountData);
const mockUpdateProfile = jest.mocked(updateProfile);
const mockUpdateSettings = jest.mocked(updateSettings);
const mockPermission = jest.mocked(requestReminderPermission);
const mockSync = jest.mocked(syncReminders);
const mockPetMeta = jest.mocked(updatePetMeta);

const setPlatform = (os: string) => {
  Object.defineProperty(Platform, 'OS', { configurable: true, get: () => os });
};

const profile = (settings: Partial<UserProfile['settings']> = {}): UserProfile => ({
  uid: 'u1',
  coins: 0,
  lastRewardDay: 0,
  pet: null,
  username: 'jane',
  email: 'jane@example.com',
  sex: 'female',
  birthday: new Date(1995, 5, 15),
  profileComplete: true,
  xp: 0,
  level: 1,
  streak: { current: 0, best: 0, lastWorkoutDate: null },
  totals: { workouts: 0, sets: 0, volume: 0, seconds: 0 },
  achievements: {},
  settings: {
    theme: 'system',
    notifications: false,
    reminderTime: '18:00',
    restSeconds: 90,
    ...settings,
  },
});

const signedIn = (settings: Partial<UserProfile['settings']> = {}) =>
  useAuthStore.setState({
    user: { uid: 'u1' } as never,
    profile: profile(settings),
    deletingAccount: false,
  });

beforeEach(() => {
  jest.clearAllMocks();
  setPlatform('android');
  jest.spyOn(Appearance, 'setColorScheme').mockImplementation(() => undefined);
  useThemeStore.setState({ mode: 'system' });
  signedIn();
  mockGetUser.mockReturnValue({ uid: 'u1', email: 'jane@example.com' } as never);
  mockHasPassword.mockReturnValue(true);
  mockUpdateSettings.mockResolvedValue(undefined);
  mockSync.mockResolvedValue(undefined);
  mockSignOut.mockResolvedValue(undefined);
  mockPermission.mockResolvedValue('granted');
  mockPetMeta.mockResolvedValue(undefined);
});

describe('SettingsScreen', () => {
  it('shows the account and links to profile, password, privacy and terms', async () => {
    await render(<SettingsScreen />);
    expect(screen.getByText('jane')).toBeOnTheScreen();
    expect(screen.getByText('jane@example.com')).toBeOnTheScreen();
    expect(screen.getByText(/^Level \d+ · [\d,]+ XP$/)).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Edit profile' }));
    expect(mockPush).toHaveBeenCalledWith(SETTINGS_PROFILE_HREF);
    await fireEvent.press(screen.getByRole('button', { name: 'Change password' }));
    expect(mockPush).toHaveBeenCalledWith(SETTINGS_PASSWORD_HREF);
    await fireEvent.press(screen.getByRole('button', { name: 'Privacy Policy' }));
    expect(mockPush).toHaveBeenCalledWith('/privacy');
    await fireEvent.press(screen.getByRole('button', { name: 'Terms of Service' }));
    expect(mockPush).toHaveBeenCalledWith(TERMS_HREF);
  });

  describe('rename Pip', () => {
    const withPet = () =>
      useAuthStore.setState({
        profile: { ...profile(), pet: newPet('Mochi', Date.now()) },
      });

    it('is listed under Edit profile once Pip has hatched', async () => {
      withPet();
      await render(<SettingsScreen />);
      const names = screen
        .getAllByRole('button')
        .map((b) => b.props.accessibilityLabel ?? '')
        .filter((l: string) => /^(Edit profile|Rename Pip|Change password)/.test(l));
      expect(names[0]).toMatch(/^Edit profile/);
      expect(names[1]).toMatch(/^Rename Pip/);
      expect(names[2]).toMatch(/^Change password/);
    });

    it('is hidden when there is no Pip yet', async () => {
      await render(<SettingsScreen />);
      expect(screen.queryByRole('button', { name: /^Rename Pip/ })).toBeNull();
    });

    it('saves the new name and says so', async () => {
      withPet();
      await render(<SettingsScreen />);

      await fireEvent.press(screen.getByRole('button', { name: /^Rename Pip/ }));
      await fireEvent.changeText(await screen.findByLabelText('Name'), 'Biscuit');
      await fireEvent.press(screen.getByRole('button', { name: 'Save name' }));
      await waitFor(() => expect(mockPetMeta).toHaveBeenCalledWith('u1', { name: 'Biscuit' }));
      expect(showSuccess).toHaveBeenCalledWith('Renamed', 'Say hi to Biscuit.');
    });

    it('reports a failure and keeps the sheet open', async () => {
      withPet();
      mockPetMeta.mockRejectedValue(new Error('offline'));
      await render(<SettingsScreen />);

      await fireEvent.press(screen.getByRole('button', { name: /^Rename Pip/ }));
      await fireEvent.changeText(await screen.findByLabelText('Name'), 'Biscuit');
      await fireEvent.press(screen.getByRole('button', { name: 'Save name' }));
      await waitFor(() =>
        expect(showError).toHaveBeenCalledWith(
          'Could not rename Pip',
          'Check your connection and try again.',
        ),
      );
      expect(screen.getByLabelText('Name')).toBeOnTheScreen();
    });
  });

  it('hides Change password for Google accounts', async () => {
    mockHasPassword.mockReturnValue(false);
    await render(<SettingsScreen />);
    expect(screen.queryByRole('button', { name: 'Change password' })).toBeNull();
  });

  describe('sound effects', () => {
    it('is on by default, switches off and on, and confirms turning on with a sound', async () => {
      useAuthStore.setState({
        profile: { ...profile(), pet: newPet('Mochi', Date.now()) },
      });
      useSoundStore.setState({ enabled: true });
      await render(<SettingsScreen />);
      expect(screen.getByRole('switch', { name: 'Sound effects' })).toBeChecked();

      await fireEvent.press(screen.getByRole('switch', { name: 'Sound effects' }));
      expect(useSoundStore.getState().enabled).toBe(false);
      expect(playSfx).not.toHaveBeenCalled();

      await fireEvent.press(screen.getByRole('switch', { name: 'Sound effects' }));
      expect(useSoundStore.getState().enabled).toBe(true);
      expect(playSfx).toHaveBeenCalledWith('pip-happy', expect.anything());
    });
  });

  describe('workout notification', () => {
    afterEach(() => jest.mocked(liveNotificationSupported).mockReturnValue(false));

    it('is hidden where the notification cannot run (web, iOS, Expo Go)', async () => {
      signedIn();
      await render(<SettingsScreen />);
      expect(screen.queryByRole('switch', { name: 'Workout notification' })).toBeNull();
    });

    it('switches on and off, and remembers it', async () => {
      jest.mocked(liveNotificationSupported).mockReturnValue(true);
      useLiveNotificationStore.setState({ enabled: true });
      signedIn();
      await render(<SettingsScreen />);
      const toggle = screen.getByRole('switch', { name: 'Workout notification' });
      expect(toggle).toBeChecked();

      await fireEvent.press(toggle);
      expect(useLiveNotificationStore.getState().enabled).toBe(false);
      await fireEvent.press(screen.getByRole('switch', { name: 'Workout notification' }));
      expect(useLiveNotificationStore.getState().enabled).toBe(true);
    });
  });

  describe('Pip animation', () => {
    it('switches "Always animate Pip" on and off, and remembers it', async () => {
      useAuthStore.setState({
        profile: { ...profile(), pet: newPet('Mochi', Date.now()) },
      });
      usePetMotionStore.setState({ alwaysAnimate: false });
      await render(<SettingsScreen />);
      const toggle = screen.getByRole('switch', { name: 'Always animate Pip' });
      expect(toggle).not.toBeChecked();

      await fireEvent.press(toggle);
      expect(usePetMotionStore.getState().alwaysAnimate).toBe(true);
      expect(screen.getByRole('switch', { name: 'Always animate Pip' })).toBeChecked();

      await fireEvent.press(screen.getByRole('switch', { name: 'Always animate Pip' }));
      expect(usePetMotionStore.getState().alwaysAnimate).toBe(false);
    });
  });

  describe('rest between sets', () => {
    it('shows the current rest and saves a new one', async () => {
      signedIn({ restSeconds: 120 });
      await render(<SettingsScreen />);
      expect(screen.getByRole('radio', { name: '2 min' })).toBeSelected();

      await fireEvent.press(screen.getByRole('radio', { name: '3 min' }));
      expect(mockUpdateSettings).toHaveBeenCalledWith('u1', { restSeconds: 180 });
    });

    it('starts on 90 seconds', async () => {
      await render(<SettingsScreen />);
      expect(screen.getByRole('radio', { name: '90s' })).toBeSelected();
    });
  });

  describe('theme', () => {
    it('applies the choice now and saves it to the profile', async () => {
      await render(<SettingsScreen />);
      await fireEvent.press(screen.getByRole('radio', { name: 'Dark' }));

      expect(useThemeStore.getState().mode).toBe('dark');
      expect(Appearance.setColorScheme).toHaveBeenCalledWith('dark');
      expect(mockUpdateSettings).toHaveBeenCalledWith('u1', { theme: 'dark' });
    });

    it('keeps the local choice but says so when saving fails', async () => {
      mockUpdateSettings.mockRejectedValue({ code: 'unavailable' });
      await render(<SettingsScreen />);
      await fireEvent.press(screen.getByRole('radio', { name: 'Light' }));

      await waitFor(() =>
        expect(showError).toHaveBeenCalledWith('Could not save theme', expect.any(String)),
      );
      expect(useThemeStore.getState().mode).toBe('light');
    });
  });

  describe('workout reminders', () => {
    it('turns on after permission is granted; the time picker waits until then', async () => {
      await render(<SettingsScreen />);
      expect(screen.getByRole('button', { name: 'Later by 15 minutes' })).toBeDisabled();

      await fireEvent.press(screen.getByRole('switch', { name: 'Workout reminders' }));

      await waitFor(() =>
        expect(mockUpdateSettings).toHaveBeenCalledWith('u1', { notifications: true }),
      );
    });

    it('shows the saved time and steps it in 15-minute and 1-hour moves', async () => {
      signedIn({ notifications: true, reminderTime: '18:00' });
      await render(<SettingsScreen />);
      expect(screen.getByText('6:00 PM')).toBeOnTheScreen();

      await fireEvent.press(screen.getByRole('button', { name: 'Later by 15 minutes' }));
      expect(mockUpdateSettings).toHaveBeenLastCalledWith('u1', { reminderTime: '18:15' });

      await fireEvent.press(screen.getByRole('button', { name: 'Earlier by 1 hour' }));
      expect(mockUpdateSettings).toHaveBeenLastCalledWith('u1', { reminderTime: '17:00' });
    });

    it('stays off and explains when the user denies permission', async () => {
      mockPermission.mockResolvedValue('denied');
      await render(<SettingsScreen />);
      await fireEvent.press(screen.getByRole('switch', { name: 'Workout reminders' }));

      await waitFor(() =>
        expect(showError).toHaveBeenCalledWith('Notifications are off', expect.any(String)),
      );
      expect(mockUpdateSettings).not.toHaveBeenCalled();
    });

    it('stays off when reminders are not available in this build', async () => {
      mockPermission.mockResolvedValue('unavailable');
      await render(<SettingsScreen />);
      await fireEvent.press(screen.getByRole('switch', { name: 'Workout reminders' }));

      await waitFor(() =>
        expect(showError).toHaveBeenCalledWith('Reminders unavailable', expect.any(String)),
      );
      expect(mockUpdateSettings).not.toHaveBeenCalled();
    });

    it('turns off without asking for permission', async () => {
      signedIn({ notifications: true });
      await render(<SettingsScreen />);
      await fireEvent.press(screen.getByRole('switch', { name: 'Workout reminders' }));

      await waitFor(() =>
        expect(mockUpdateSettings).toHaveBeenCalledWith('u1', { notifications: false }),
      );
      expect(mockPermission).not.toHaveBeenCalled();
    });

    it('is disabled on web, with an explanation', async () => {
      setPlatform('web');
      await render(<SettingsScreen />);
      expect(screen.getByText('Reminders work in the mobile app.')).toBeOnTheScreen();
      expect(screen.getByLabelText('Workout reminders')).toBeDisabled();
    });
  });

  describe('log out', () => {
    it('signs out, cancels reminders, clears in-memory data and says so', async () => {
      useVotesStore.getState().setVote('s1', 1);
      await render(<SettingsScreen />);
      await fireEvent.press(screen.getByRole('button', { name: 'Log out' }));

      await waitFor(() => expect(showSuccess).toHaveBeenCalledWith('Logged out'));
      expect(mockSignOut).toHaveBeenCalled();
      expect(mockSync).toHaveBeenCalledWith(null);
      expect(useVotesStore.getState().votes).toEqual({});
    });

    it('reports a failure and keeps the data', async () => {
      mockSignOut.mockRejectedValue({ code: 'unavailable' });
      useVotesStore.getState().setVote('s1', 1);
      await render(<SettingsScreen />);
      await fireEvent.press(screen.getByRole('button', { name: 'Log out' }));

      await waitFor(() =>
        expect(showError).toHaveBeenCalledWith('Could not log out', expect.any(String)),
      );
      expect(useVotesStore.getState().votes).toEqual({ s1: 1 });
    });
  });
});

describe('Delete account', () => {
  const openSheet = async () => {
    await render(<EditProfileScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Delete account' }));
  };
  const next = () => fireEvent.press(screen.getByRole('button', { name: 'Continue' }));
  const final = async () =>
    fireEvent.press(await screen.findByRole('button', { name: 'Delete my account forever' }));
  /** Both steps: password, Continue, then the final button. */
  const confirm = async () => {
    await next();
    await final();
  };

  beforeEach(() => {
    mockReauthPassword.mockResolvedValue(undefined);
    mockReauthGoogle.mockResolvedValue(undefined);
    mockDeleteData.mockResolvedValue(undefined);
    mockDeleteAuth.mockResolvedValue(undefined);
  });

  it('lives in the edit profile screen, not in Settings', async () => {
    await render(<SettingsScreen />);
    expect(screen.queryByRole('button', { name: 'Delete account' })).toBeNull();
    await screen.unmount();
    await render(<EditProfileScreen />);
    expect(screen.getByRole('button', { name: 'Delete account' })).toBeOnTheScreen();
    expect(screen.getByText(/All your progress will be lost\s+forever/)).toBeOnTheScreen();
  });

  it('warns that all progress is lost forever before asking for anything', async () => {
    await openSheet();
    expect(screen.getByText('All your progress will be lost forever')).toBeOnTheScreen();
    expect(screen.getByText(/nobody can bring it back/)).toBeOnTheScreen();
  });

  it('asks for the password and does nothing until it is typed', async () => {
    await openSheet();
    await next();
    expect(await screen.findByText('Enter your password to continue')).toBeOnTheScreen();
    expect(mockReauthPassword).not.toHaveBeenCalled();
    expect(mockDeleteData).not.toHaveBeenCalled();
  });

  it('needs a second, separate confirmation after the password', async () => {
    await openSheet();
    await fireEvent.changeText(screen.getByLabelText('Confirm with your password'), 'secret1');
    await next();

    // The password was checked, but nothing is deleted until the final button.
    await waitFor(() => expect(mockReauthPassword).toHaveBeenCalledTimes(1));
    expect(await screen.findByText('Are you sure?')).toBeOnTheScreen();
    expect(screen.getByText('All your progress will be lost forever')).toBeOnTheScreen();
    expect(mockDeleteData).not.toHaveBeenCalled();
    expect(mockDeleteAuth).not.toHaveBeenCalled();

    await final();
    await waitFor(() => expect(mockDeleteAuth).toHaveBeenCalled());
  });

  it('can go back from the final confirmation without deleting', async () => {
    await openSheet();
    await fireEvent.changeText(screen.getByLabelText('Confirm with your password'), 'secret1');
    await next();
    await fireEvent.press(await screen.findByRole('button', { name: 'Go back' }));
    expect(await screen.findByLabelText('Confirm with your password')).toBeOnTheScreen();
    expect(mockDeleteData).not.toHaveBeenCalled();
  });

  it('re-authenticates, deletes the data and then the account, in that order', async () => {
    await openSheet();
    await fireEvent.changeText(screen.getByLabelText('Confirm with your password'), 'secret1');
    await confirm();

    await waitFor(() => expect(mockDeleteAuth).toHaveBeenCalled());
    expect(mockReauthPassword).toHaveBeenCalledWith(expect.anything(), 'secret1');
    expect(mockDeleteData).toHaveBeenCalledWith('u1', { deleteSplits: true });
    // Signed in again right before deleting.
    expect(mockReauthPassword.mock.invocationCallOrder.at(-1)).toBeLessThan(
      mockDeleteData.mock.invocationCallOrder[0],
    );
    expect(mockDeleteData.mock.invocationCallOrder[0]).toBeLessThan(
      mockDeleteAuth.mock.invocationCallOrder[0],
    );
    expect(mockSync).toHaveBeenCalledWith(null);
    expect(showSuccess).toHaveBeenCalledWith('Account deleted', expect.any(String));
    expect(useAuthStore.getState().deletingAccount).toBe(false);
  });

  it('keeps the auth gate steady while the data is being removed', async () => {
    let during: boolean | undefined;
    mockDeleteData.mockImplementation(async () => {
      during = useAuthStore.getState().deletingAccount;
    });
    await openSheet();
    await fireEvent.changeText(screen.getByLabelText('Confirm with your password'), 'secret1');
    await confirm();

    await waitFor(() => expect(mockDeleteAuth).toHaveBeenCalled());
    expect(during).toBe(true);
  });

  it('keeps the published splits when that box is unticked', async () => {
    await openSheet();
    await fireEvent.press(
      screen.getByRole('checkbox', { name: 'Also delete the splits I published' }),
    );
    await fireEvent.changeText(screen.getByLabelText('Confirm with your password'), 'secret1');
    await confirm();

    await waitFor(() => expect(mockDeleteData).toHaveBeenCalledWith('u1', { deleteSplits: false }));
  });

  it('shows a wrong password on the field and deletes nothing', async () => {
    // The sheet recognises the app's own error class.
    const { AppAuthError } = jest.requireActual('@/features/auth/errors');
    mockReauthPassword.mockRejectedValue(new AppAuthError('wrong-password'));

    await openSheet();
    await fireEvent.changeText(screen.getByLabelText('Confirm with your password'), 'nope');
    await next();

    expect(await screen.findByText('Your current password is incorrect.')).toBeOnTheScreen();
    // Stays on the password step: the final button never appears.
    expect(screen.queryByRole('button', { name: 'Delete my account forever' })).toBeNull();
    expect(mockDeleteData).not.toHaveBeenCalled();
    expect(mockDeleteAuth).not.toHaveBeenCalled();
  });

  it('stops and reports a failure while deleting data, without deleting the account', async () => {
    mockDeleteData.mockRejectedValue({ code: 'unavailable' });
    await openSheet();
    await fireEvent.changeText(screen.getByLabelText('Confirm with your password'), 'secret1');
    await confirm();

    await waitFor(() =>
      expect(showError).toHaveBeenCalledWith('Could not delete account', expect.any(String)),
    );
    expect(mockDeleteAuth).not.toHaveBeenCalled();
    expect(useAuthStore.getState().deletingAccount).toBe(false);
  });

  it('uses Google to confirm for Google accounts, with no password box', async () => {
    mockHasPassword.mockReturnValue(false);
    await openSheet();
    expect(screen.queryByLabelText('Confirm with your password')).toBeNull();

    await confirm();
    await waitFor(() => expect(mockReauthGoogle).toHaveBeenCalled());

    await waitFor(() => expect(mockDeleteAuth).toHaveBeenCalled());
    expect(mockReauthGoogle).toHaveBeenCalled();
    expect(mockReauthPassword).not.toHaveBeenCalled();
  });

  it('can be cancelled', async () => {
    await openSheet();
    await fireEvent.press(screen.getByRole('button', { name: 'Cancel' }));
    expect(mockDeleteData).not.toHaveBeenCalled();
  });
});

describe('EditProfileScreen', () => {
  it('starts from the saved profile', async () => {
    await render(<EditProfileScreen />);
    expect(screen.getByLabelText('Username').props.value).toBe('jane');
    expect(screen.getByRole('radio', { name: 'Female' })).toBeSelected();
  });

  it('saves changes and goes back', async () => {
    mockUpdateProfile.mockResolvedValue(true);
    await render(<EditProfileScreen />);
    await fireEvent.changeText(screen.getByLabelText('Username'), 'Jane_New');
    await fireEvent.press(screen.getByRole('radio', { name: 'Male' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Save changes' }));

    await waitFor(() => expect(mockUpdateProfile).toHaveBeenCalledTimes(1));
    const [owner, current, values] = mockUpdateProfile.mock.calls[0];
    expect(owner).toEqual({ uid: 'u1', email: 'jane@example.com' });
    expect(current).toBe('jane');
    expect(values).toMatchObject({ username: 'jane_new', sex: 'male' });
    expect(showSuccess).toHaveBeenCalledWith('Profile saved', 'Your new username is active.');
    expect(mockBack).toHaveBeenCalled();
  });

  it('shows the saved avatar and keeps a new choice on this device', async () => {
    mockUpdateProfile.mockResolvedValue(false);
    useAvatarStore.setState({ byUid: { u1: 'laurel' }, pending: null });
    await render(<EditProfileScreen />);
    expect(screen.getByRole('radio', { name: 'Laurel' })).toBeChecked();

    await fireEvent.press(screen.getByRole('radio', { name: 'Goggles' }));
    expect(screen.getByRole('radio', { name: 'Goggles' })).toBeChecked();
    // Nothing is kept until the profile is saved.
    expect(useAvatarStore.getState().byUid.u1).toBe('laurel');
    await fireEvent.press(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(useAvatarStore.getState().byUid.u1).toBe('goggles'));
  });

  it('shows "username taken" on the field and stays', async () => {
    const { AppAuthError } = jest.requireActual('@/features/auth/errors');
    mockUpdateProfile.mockRejectedValue(new AppAuthError('username-taken'));
    await render(<EditProfileScreen />);
    await fireEvent.changeText(screen.getByLabelText('Username'), 'taken');
    await fireEvent.press(screen.getByRole('button', { name: 'Save changes' }));

    expect(await screen.findByText(/already taken/)).toBeOnTheScreen();
    expect(mockBack).not.toHaveBeenCalled();
  });

  it('validates before saving', async () => {
    await render(<EditProfileScreen />);
    await fireEvent.changeText(screen.getByLabelText('Username'), 'ab');
    await fireEvent.press(screen.getByRole('button', { name: 'Save changes' }));

    expect(await screen.findByText(/at least 3 characters/)).toBeOnTheScreen();
    expect(mockUpdateProfile).not.toHaveBeenCalled();
  });

  it('waits for the profile to load', async () => {
    useAuthStore.setState({ profile: null });
    await render(<EditProfileScreen />);
    expect(screen.getByLabelText('Loading your profile')).toBeOnTheScreen();
  });
});

describe('ChangePasswordScreen', () => {
  const fill = async (current: string, next: string, confirm: string) => {
    await fireEvent.changeText(screen.getByLabelText('Current password'), current);
    await fireEvent.changeText(screen.getByLabelText('New password'), next);
    await fireEvent.changeText(screen.getByLabelText('Confirm new password'), confirm);
    await fireEvent.press(screen.getByRole('button', { name: 'Change password' }));
  };

  it('changes the password and goes back', async () => {
    mockChangePassword.mockResolvedValue(undefined);
    await render(<ChangePasswordScreen />);
    await fill('old-pass1', 'new-pass2', 'new-pass2');

    await waitFor(() => expect(mockChangePassword).toHaveBeenCalledWith('old-pass1', 'new-pass2'));
    expect(showSuccess).toHaveBeenCalledWith('Password changed', expect.any(String));
    expect(mockBack).toHaveBeenCalled();
  });

  it('shows validation messages instead of calling the server', async () => {
    await render(<ChangePasswordScreen />);
    await fill('old-pass1', 'new-pass2', 'different1');
    expect(await screen.findByText('Passwords do not match')).toBeOnTheScreen();
    expect(mockChangePassword).not.toHaveBeenCalled();
  });

  it('puts a wrong current password on its field', async () => {
    const { AppAuthError } = jest.requireActual('@/features/auth/errors');
    mockChangePassword.mockRejectedValue(new AppAuthError('wrong-password'));
    await render(<ChangePasswordScreen />);
    await fill('bad-pass1', 'new-pass2', 'new-pass2');

    expect(await screen.findByText('Your current password is incorrect.')).toBeOnTheScreen();
    expect(mockBack).not.toHaveBeenCalled();
  });

  it('explains instead of showing a form for Google accounts', async () => {
    mockHasPassword.mockReturnValue(false);
    await render(<ChangePasswordScreen />);
    expect(screen.getByText('No password to change')).toBeOnTheScreen();
    expect(screen.queryByLabelText('Current password')).toBeNull();
  });
});

describe('useThemeSync', () => {
  it('applies the theme saved on the profile', async () => {
    await renderHook(() => useThemeSync('dark'));
    expect(useThemeStore.getState().mode).toBe('dark');
  });

  it('does nothing until the profile has loaded', async () => {
    useThemeStore.setState({ mode: 'light' });
    await renderHook(() => useThemeSync(undefined));
    expect(useThemeStore.getState().mode).toBe('light');
  });
});

describe('useReminderSync', () => {
  const training: PlanDay = {
    title: 'Push',
    restDay: false,
    exercises: [
      {
        id: 'a',
        name: 'Bench',
        sets: 3,
        reps: 8,
        primaryMuscles: ['chest'],
        secondaryMuscles: [],
        order: 0,
      },
    ],
  };
  const plan = { ...emptyWeekPlan(), mon: training };

  it('schedules one reminder per training day when on', async () => {
    await renderHook(() =>
      useReminderSync({ enabled: true, time: '07:00', plan, planLoaded: true }),
    );
    expect(mockSync).toHaveBeenCalledTimes(1);
    const reminders = mockSync.mock.calls[0][0];
    expect(reminders).toHaveLength(1);
    expect(reminders?.[0]).toMatchObject({ day: 'mon', hour: 7, minute: 0 });
  });

  it('clears reminders when off', async () => {
    await renderHook(() =>
      useReminderSync({ enabled: false, time: '07:00', plan, planLoaded: true }),
    );
    expect(mockSync).toHaveBeenCalledWith(null);
  });

  it('waits for the plan, so an empty first snapshot cannot wipe the reminders', async () => {
    await renderHook(() =>
      useReminderSync({ enabled: true, time: '07:00', plan: emptyWeekPlan(), planLoaded: false }),
    );
    expect(mockSync).not.toHaveBeenCalled();
  });

  it('waits for the profile settings', async () => {
    await renderHook(() =>
      useReminderSync({ enabled: undefined, time: undefined, plan, planLoaded: true }),
    );
    expect(mockSync).not.toHaveBeenCalled();
  });

  it('reschedules when the plan changes', async () => {
    usePlanStore.setState({ plan });
    const { rerender } = await renderHook(
      (props: { plan: typeof plan }) =>
        useReminderSync({ enabled: true, time: '07:00', plan: props.plan, planLoaded: true }),
      { initialProps: { plan } },
    );
    await rerender({ plan: { ...plan, tue: training } });
    expect(mockSync).toHaveBeenCalledTimes(2);
    expect(mockSync.mock.calls[1][0]).toHaveLength(2);
  });
});

describe('Guest account screens', () => {
  const asGuest = () =>
    useAuthStore.setState({
      user: { uid: GUEST_UID } as never,
      profile: { ...profile(), uid: GUEST_UID, email: '' },
    });

  beforeEach(() => {
    asGuest();
    useGuestStore.getState().erase();
    useGuestStore.setState({ active: true });
  });

  it('tells a guest the data lives on this phone, with no log out or password', async () => {
    await render(<SettingsScreen />);
    expect(screen.getByText('Saved on this phone only')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Log out' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Change password' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Edit profile' })).toBeTruthy();
  });

  it('does not show the guest note to a signed-in user', async () => {
    signedIn();
    await render(<SettingsScreen />);
    expect(screen.queryByText('Saved on this phone only')).toBeNull();
    expect(screen.getByRole('button', { name: 'Log out' })).toBeTruthy();
  });

  it('erases the guest data from Edit profile after a confirmation', async () => {
    useGuestStore.getState().setProfile({
      username: 'jane',
      sex: 'female',
      birthday: '1995-06-15T00:00:00.000Z',
      createdAt: 1,
      coins: 0,
      lastRewardDay: 0,
      pet: null,
      xp: 10,
      level: 1,
      streak: { current: 0, best: 0, lastWorkoutDate: null },
      totals: { workouts: 0, sets: 0, volume: 0, seconds: 0 },
      achievements: {},
      settings: { theme: 'system', notifications: false, reminderTime: '18:00', restSeconds: 90 },
    });
    await render(<EditProfileScreen />);
    expect(screen.queryByText(/cannot be changed here/)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Delete account' })).toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: 'Erase guest data' }));
    expect(useGuestStore.getState().profile).not.toBeNull();
    await fireEvent.press(await screen.findByRole('button', { name: 'Erase everything' }));

    await waitFor(() => expect(useGuestStore.getState().profile).toBeNull());
    expect(useGuestStore.getState().active).toBe(false);
    expect(mockDeleteAuth).not.toHaveBeenCalled();
    expect(mockDeleteData).not.toHaveBeenCalled();
  });
});
