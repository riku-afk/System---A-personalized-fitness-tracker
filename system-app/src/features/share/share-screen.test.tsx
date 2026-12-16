import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import ShareWorkoutScreen from '@/app/(tabs)/workouts/share';
import type { Session } from '@/features/sessions/logic';
import { choosePhoto, takePhoto } from '@/features/share/backgroundPhoto';
import { DEFAULT_CARD_OPTIONS } from '@/features/share/cardData';
import { saveCard, shareCard } from '@/features/share/exportCard';
import { HISTORY_HREF } from '@/lib/routes';
import { showError, showSuccess } from '@/lib/toast';
import { useAuthStore } from '@/store/auth';
import { useSessionsStore } from '@/store/sessions';
import { useShareOptionsStore } from '@/store/shareOptions';

const mockReplace = jest.fn();
let mockParams: Record<string, string> = {};

jest.mock('expo-router', () => ({
  useRouter: () => ({ replace: mockReplace, push: jest.fn() }),
  useLocalSearchParams: () => mockParams,
  Stack: { Screen: () => null },
}));
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('@/lib/firebase', () => ({ auth: {}, db: {} }));
jest.mock('@/lib/toast', () => ({
  showSuccess: jest.fn(),
  showError: jest.fn(),
  showInfo: jest.fn(),
}));
jest.mock('@/features/share/exportCard', () => ({ shareCard: jest.fn(), saveCard: jest.fn() }));
jest.mock('@/features/share/backgroundPhoto', () => ({
  takePhoto: jest.fn(),
  choosePhoto: jest.fn(),
}));

const share = jest.mocked(shareCard);
const save = jest.mocked(saveCard);
const camera = jest.mocked(takePhoto);
const gallery = jest.mocked(choosePhoto);

const session: Session = {
  id: 'abc123',
  title: 'Push Day',
  dayOfWeek: 'mon',
  startedAt: new Date('2026-12-14T18:00:00').getTime(),
  endedAt: new Date('2026-12-14T19:02:00').getTime(),
  totalVolume: 400,
  totalSets: 1,
  xpEarned: 90,
  exercises: [
    {
      exerciseId: 'bench',
      name: 'Bench Press',
      primaryMuscles: ['chest'],
      secondaryMuscles: [],
      sets: [{ reps: 8, weight: 50, done: true }],
    },
  ],
};

const PHOTO = { uri: 'file:///photo.jpg', width: 4000, height: 3000 };

const cardLabel = () => screen.getByLabelText(/^Workout card:/).props.accessibilityLabel as string;

beforeEach(() => {
  jest.clearAllMocks();
  mockParams = { id: 'abc123' };
  useAuthStore.setState({
    user: { uid: 'u1' } as never,
    profile: {
      username: 'pip_guest',
      sex: 'male',
      level: 5,
      streak: { current: 2, best: 2, lastWorkoutDate: null },
    } as never,
  });
  useSessionsStore.getState().reset();
  useSessionsStore.getState().setSessions([session]);
  useShareOptionsStore.setState({ options: DEFAULT_CARD_OPTIONS });
});

describe('share workout screen', () => {
  it('shows a preview of the card with the workout numbers', async () => {
    await render(<ShareWorkoutScreen />);
    const label = cardLabel();
    expect(label).toContain('Push Day');
    expect(label).toContain('Volume 400 kg');
    expect(label).toContain('XP earned +90');
    expect(label).toContain('Level 5');
    expect(label).not.toContain('pip_guest');
  });

  it('says so when the workout does not exist', async () => {
    useSessionsStore.getState().setSessions([]);
    await render(<ShareWorkoutScreen />);
    expect(await screen.findByText('Workout not found')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Back to history' }));
    expect(mockReplace).toHaveBeenCalledWith(HISTORY_HREF);
  });

  it('hides a number when its box is unticked, and puts the username on when asked', async () => {
    await render(<ShareWorkoutScreen />);
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Show Volume' }));
    expect(cardLabel()).not.toContain('Volume');
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Show My username' }));
    expect(cardLabel()).toContain('By pip_guest.');
  });

  it('remembers the layout and the shape that were chosen', async () => {
    await render(<ShareWorkoutScreen />);
    await fireEvent.press(screen.getByRole('radio', { name: 'Muscles' }));
    await fireEvent.press(screen.getByRole('radio', { name: 'Square' }));
    expect(useShareOptionsStore.getState().options).toMatchObject({
      template: 'muscles',
      shape: 'square',
    });
  });

  it('hides the background choices for a transparent sticker', async () => {
    await render(<ShareWorkoutScreen />);
    expect(screen.getByRole('radio', { name: 'Lime' })).toBeTruthy();
    await fireEvent.press(
      screen.getByRole('checkbox', { name: 'Transparent sticker, no background' }),
    );
    expect(screen.queryByRole('radio', { name: 'Lime' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Take photo' })).toBeNull();
    expect(useShareOptionsStore.getState().options.sticker).toBe(true);
  });

  it('shares the card with the current options', async () => {
    share.mockResolvedValue('done');
    await render(<ShareWorkoutScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Share' }));
    await waitFor(() => expect(share).toHaveBeenCalledTimes(1));
    expect(share.mock.calls[0][1]).toEqual(DEFAULT_CARD_OPTIONS);
    expect(showError).not.toHaveBeenCalled();
  });

  it('tells the user when the picture could not be made or sharing is missing', async () => {
    share.mockResolvedValueOnce('failed');
    await render(<ShareWorkoutScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Share' }));
    await waitFor(() =>
      expect(showError).toHaveBeenCalledWith('Could not make the picture', 'Please try again.'),
    );

    share.mockResolvedValueOnce('unavailable');
    await fireEvent.press(screen.getByRole('button', { name: 'Share' }));
    await waitFor(() =>
      expect(showError).toHaveBeenCalledWith('Sharing is not available here', expect.any(String)),
    );
  });

  it('saves to the photos and confirms', async () => {
    save.mockResolvedValue('done');
    await render(<ShareWorkoutScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Save to photos' }));
    await waitFor(() => expect(showSuccess).toHaveBeenCalledWith('Saved to your photos'));
  });

  it('explains how to fix a refused photo permission', async () => {
    save.mockResolvedValue('denied');
    await render(<ShareWorkoutScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Save to photos' }));
    await waitFor(() =>
      expect(showError).toHaveBeenCalledWith(
        'Cannot save the picture',
        expect.stringContaining('device settings'),
      ),
    );
  });

  it('uses a chosen picture as the background', async () => {
    gallery.mockResolvedValue({ status: 'ok', photo: PHOTO });
    await render(<ShareWorkoutScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Choose photo' }));
    await waitFor(() => expect(useShareOptionsStore.getState().options.background).toBe('photo'));
    expect(screen.queryByText(/Pick a picture below/)).toBeNull();
  });

  it('lets the user crop a chosen photo, then go back to sharing', async () => {
    gallery.mockResolvedValue({ status: 'ok', photo: PHOTO });
    await render(<ShareWorkoutScreen />);
    expect(screen.queryByRole('button', { name: 'Crop photo' })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Choose photo' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Crop photo' }));

    expect(screen.getByText('Crop your photo')).toBeTruthy();
    expect(screen.getByLabelText(/Crop area/)).toBeTruthy();
    // Sharing is out of the way until the user is done.
    expect(screen.queryByRole('button', { name: 'Share' })).toBeNull();
    // Zooming is done by pinching the photo, so there are no zoom buttons.
    expect(screen.queryByRole('button', { name: 'Zoom in' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Zoom out' })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Fit whole photo' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Fill the card' }));

    await fireEvent.press(screen.getByRole('button', { name: 'Done' }));
    expect(screen.getByRole('button', { name: 'Share' })).toBeTruthy();
    expect(screen.queryByLabelText(/Crop area/)).toBeNull();
  });

  it('asks for a picture when the photo background has none yet', async () => {
    await render(<ShareWorkoutScreen />);
    await fireEvent.press(screen.getByRole('radio', { name: 'Photo' }));
    expect(await screen.findByText(/Pick a picture below/)).toBeTruthy();
  });

  it('explains a refused camera, and stays quiet when the user cancels', async () => {
    camera.mockResolvedValueOnce({ status: 'denied' });
    await render(<ShareWorkoutScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Take photo' }));
    await waitFor(() =>
      expect(showError).toHaveBeenCalledWith('Camera is off', expect.any(String)),
    );

    jest.mocked(showError).mockClear();
    camera.mockResolvedValueOnce({ status: 'cancelled' });
    await fireEvent.press(screen.getByRole('button', { name: 'Take photo' }));
    await waitFor(() => expect(camera).toHaveBeenCalledTimes(2));
    expect(showError).not.toHaveBeenCalled();
  });
});
