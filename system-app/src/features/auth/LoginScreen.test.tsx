import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { signInWithGoogle, signInWithIdentifier } from '@/features/auth/api';
import { showError, showSuccess } from '@/lib/toast';
import { useGuestStore } from '@/store/guest';
import * as theme from '@/theme';

import LoginScreen from '@/app/(auth)/login';

jest.mock('@/features/auth/api', () => ({
  signInWithIdentifier: jest.fn(),
  signInWithGoogle: jest.fn(),
}));
jest.mock('@/lib/toast', () => ({ showSuccess: jest.fn(), showError: jest.fn() }));
jest.mock('expo-router', () => ({
  Link: ({ children }: { children: React.ReactNode }) => children,
}));

const mockSignIn = jest.mocked(signInWithIdentifier);
const mockGoogle = jest.mocked(signInWithGoogle);

beforeEach(() => jest.clearAllMocks());

async function fillAndSubmit(identifier: string, password: string) {
  await render(<LoginScreen />);
  await fireEvent.changeText(screen.getByLabelText('Username or email'), identifier);
  await fireEvent.changeText(screen.getByLabelText('Password'), password);
  await fireEvent.press(screen.getByRole('button', { name: 'Log in' }));
}

describe('LoginScreen', () => {
  it.each(['light', 'dark'] as const)('uses the %s palette for the banner', async (scheme) => {
    const colors = theme.palettes[scheme];
    const currentTheme = jest.spyOn(theme, 'useTheme').mockReturnValue({ scheme, colors });
    try {
      await render(<LoginScreen />);
      const wordmark = screen.getByText('System');
      expect(wordmark).toHaveStyle({ color: colors.primary });
      expect(wordmark.parent).toHaveStyle({
        backgroundColor: colors.background,
        borderBottomColor: colors.primary,
      });
    } finally {
      currentTheme.mockRestore();
    }
  });

  it('shows validation errors and does not call the API when empty', async () => {
    await render(<LoginScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Log in' }));

    expect(await screen.findByText('Enter your username or email')).toBeTruthy();
    expect(screen.getByText('Enter your password')).toBeTruthy();
    expect(mockSignIn).not.toHaveBeenCalled();
  });

  it('logs in with a username and shows the success toast', async () => {
    mockSignIn.mockResolvedValue();
    await fillAndSubmit('jane_doe', 'pw12345678');

    await waitFor(() => expect(mockSignIn).toHaveBeenCalledWith('jane_doe', 'pw12345678'));
    await waitFor(() => expect(showSuccess).toHaveBeenCalledWith('Login successful'));
  });

  it('shows a friendly error toast when login fails', async () => {
    mockSignIn.mockRejectedValue({ code: 'auth/invalid-credential' });
    await fillAndSubmit('jane@example.com', 'wrongpass1');

    await waitFor(() =>
      expect(showError).toHaveBeenCalledWith(
        'Login failed',
        'Incorrect username/email or password.',
      ),
    );
    expect(showSuccess).not.toHaveBeenCalled();
  });

  it('shows the success toast after Google sign-in', async () => {
    mockGoogle.mockResolvedValue('signed-in');
    await render(<LoginScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Continue with Google' }));

    await waitFor(() => expect(showSuccess).toHaveBeenCalledWith('Login successful'));
  });

  it('stays quiet when Google sign-in is cancelled', async () => {
    mockGoogle.mockResolvedValue('cancelled');
    await render(<LoginScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Continue with Google' }));

    await waitFor(() => expect(mockGoogle).toHaveBeenCalled());
    expect(showSuccess).not.toHaveBeenCalled();
    expect(showError).not.toHaveBeenCalled();
  });
});

describe('LoginScreen guest mode', () => {
  it('lets the user continue as a guest without signing in', async () => {
    useGuestStore.getState().erase();
    await render(<LoginScreen />);
    expect(useGuestStore.getState().active).toBe(false);

    await fireEvent.press(screen.getByRole('button', { name: 'Continue as guest' }));

    expect(useGuestStore.getState().active).toBe(true);
    expect(mockSignIn).not.toHaveBeenCalled();
    expect(mockGoogle).not.toHaveBeenCalled();
  });
});
