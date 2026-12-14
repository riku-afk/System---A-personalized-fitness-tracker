import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import HistoryDetailScreen from '@/app/(tabs)/workouts/history/[id]';
import HistoryScreen from '@/app/(tabs)/workouts/history/index';
import WorkoutSessionScreen from '@/app/(tabs)/workouts/session';
import { saveSession } from '@/features/sessions/api';
import { createSession, type Session } from '@/features/sessions/logic';
import type { PlanDay } from '@/lib/schemas';
import { WORKOUTS_HREF } from '@/lib/routes';
import { showError } from '@/lib/toast';
import { useAuthStore } from '@/store/auth';
import { useSessionStore } from '@/store/session';
import { useSessionsStore } from '@/store/sessions';

const mockReplace = jest.fn();
const mockPush = jest.fn();
let mockParams: Record<string, string> = {};

jest.mock('expo-router', () => ({
  useRouter: () => ({ replace: mockReplace, push: mockPush }),
  useLocalSearchParams: () => mockParams,
  Stack: { Screen: () => null },
}));
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('@/lib/firebase', () => ({ auth: {}, db: {} }));
jest.mock('@/lib/toast', () => ({ showSuccess: jest.fn(), showError: jest.fn() }));
jest.mock('@/features/sessions/api', () => ({
  saveSession: jest.fn(),
  deleteSession: jest.fn(),
  HISTORY_LIMIT: 60,
}));

const mockSave = jest.mocked(saveSession);

const day: PlanDay = {
  title: 'Push Day',
  restDay: false,
  exercises: [
    {
      id: 'bench',
      name: 'Bench Press',
      sets: 2,
      reps: 8,
      targetWeight: 50,
      primaryMuscles: ['chest'],
      secondaryMuscles: ['triceps'],
      order: 0,
    },
    {
      id: 'dips',
      name: 'Dips',
      sets: 1,
      reps: 10,
      primaryMuscles: ['triceps'],
      secondaryMuscles: [],
      order: 1,
    },
  ],
};

const savedSession: Session = {
  id: 'abc123',
  title: 'Push Day',
  dayOfWeek: 'mon',
  startedAt: new Date('2026-12-14T18:00:00').getTime(),
  endedAt: new Date('2026-12-14T18:45:00').getTime(),
  totalVolume: 400,
  totalSets: 1,
  xpEarned: 0,
  exercises: [
    {
      exerciseId: 'bench',
      name: 'Bench Press',
      primaryMuscles: ['chest'],
      secondaryMuscles: [],
      sets: [
        { reps: 8, weight: 50, done: true },
        { reps: 8, weight: 50, done: false },
      ],
    },
  ],
};

function startWorkout() {
  useSessionStore.getState().start(createSession('u1', 'mon', day, Date.now()));
}

beforeEach(() => {
  jest.clearAllMocks();
  mockParams = {};
  useAuthStore.setState({ user: { uid: 'u1' } as never });
  useSessionStore.setState({ session: null });
  useSessionsStore.getState().reset();
});

describe('workout session screen', () => {
  it('says so when there is no workout in progress', async () => {
    await render(<WorkoutSessionScreen />);
    expect(await screen.findByText('No workout in progress')).toBeTruthy();
  });

  it('shows the planned exercises and keeps Finish disabled until a set is ticked', async () => {
    startWorkout();
    await render(<WorkoutSessionScreen />);

    expect(await screen.findByText('Bench Press')).toBeTruthy();
    expect(screen.getByText('Dips')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Finish workout' })).toBeDisabled();
    expect(screen.queryByText('Rest')).toBeNull();
  });

  it('ticking a set updates the totals and starts the rest timer', async () => {
    startWorkout();
    await render(<WorkoutSessionScreen />);

    await fireEvent.press(await screen.findByRole('checkbox', { name: 'Bench Press set 1 done' }));

    // 50 kg x 8 reps
    expect(screen.getByText('400 kg')).toBeTruthy();
    expect(screen.getByText('Rest')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Finish workout' })).not.toBeDisabled();

    await fireEvent.press(screen.getByRole('button', { name: 'Skip' }));
    expect(screen.queryByText('Rest')).toBeNull();
  });

  it('edits weight and reps, ignoring input that is not a valid number', async () => {
    startWorkout();
    await render(<WorkoutSessionScreen />);

    const weight = await screen.findByLabelText('Bench Press set 1 weight in kilograms');
    await fireEvent.changeText(weight, '62.5');
    expect(useSessionStore.getState().session?.exercises[0].sets[0].weight).toBe(62.5);

    await fireEvent.changeText(weight, '62.5abc');
    expect(useSessionStore.getState().session?.exercises[0].sets[0].weight).toBe(62.5);

    const reps = screen.getByLabelText('Bench Press set 1 reps');
    await fireEvent.changeText(reps, '9999');
    expect(useSessionStore.getState().session?.exercises[0].sets[0].reps).toBe(8);
    await fireEvent.changeText(reps, '6');
    expect(useSessionStore.getState().session?.exercises[0].sets[0].reps).toBe(6);
  });

  it('adds and removes sets, and skips an exercise', async () => {
    startWorkout();
    await render(<WorkoutSessionScreen />);

    await fireEvent.press(await screen.findByRole('button', { name: 'Add set to Bench Press' }));
    expect(useSessionStore.getState().session?.exercises[0].sets).toHaveLength(3);

    await fireEvent.press(screen.getByRole('button', { name: 'Remove Bench Press set 3' }));
    expect(useSessionStore.getState().session?.exercises[0].sets).toHaveLength(2);

    await fireEvent.press(screen.getByRole('button', { name: 'Skip Dips' }));
    expect(useSessionStore.getState().session?.exercises[1].skipped).toBe(true);
    expect(screen.getByRole('button', { name: 'Restore Dips' })).toBeTruthy();
  });

  it('adds several exercises from the picker in one go', async () => {
    startWorkout();
    await render(<WorkoutSessionScreen />);

    await fireEvent.press(await screen.findByRole('button', { name: 'Add exercise' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Arms exercises' }));
    await fireEvent.press(screen.getByRole('checkbox', { name: /^Barbell Curl/ }));
    await fireEvent.press(screen.getByRole('button', { name: 'Core exercises' }));
    await fireEvent.press(screen.getByRole('checkbox', { name: /^Plank/ }));
    await fireEvent.press(screen.getByRole('button', { name: 'Add 2 exercises' }));

    const names = useSessionStore.getState().session?.exercises.map((e) => e.name);
    expect(names).toEqual(['Bench Press', 'Dips', 'Barbell Curl', 'Plank']);
  });

  it('finishes: saves the workout, opens its summary and clears the in-progress workout', async () => {
    mockSave.mockResolvedValue(savedSession);
    startWorkout();
    await render(<WorkoutSessionScreen />);

    await fireEvent.press(await screen.findByRole('checkbox', { name: 'Bench Press set 1 done' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Finish workout' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Finish and save' }));

    await waitFor(() => expect(mockSave).toHaveBeenCalledTimes(1));
    expect(mockSave.mock.calls[0][0]).toBe('u1');
    await waitFor(() =>
      expect(mockReplace).toHaveBeenCalledWith({
        pathname: '/workouts/history/[id]',
        params: { id: 'abc123', finished: '1' },
      }),
    );
    expect(useSessionStore.getState().session).toBeNull();
    expect(useSessionsStore.getState().sessions[0].id).toBe('abc123');
  });

  it('keeps the workout and shows an error when saving fails', async () => {
    mockSave.mockRejectedValue({ code: 'timeout' });
    startWorkout();
    await render(<WorkoutSessionScreen />);

    await fireEvent.press(await screen.findByRole('checkbox', { name: 'Bench Press set 1 done' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Finish workout' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Finish and save' }));

    await waitFor(() => expect(showError).toHaveBeenCalled());
    expect(mockReplace).not.toHaveBeenCalled();
    expect(useSessionStore.getState().session).not.toBeNull();
  });

  it('discards after confirmation', async () => {
    startWorkout();
    await render(<WorkoutSessionScreen />);

    await fireEvent.press(await screen.findByRole('button', { name: 'Discard workout' }));
    expect(useSessionStore.getState().session).not.toBeNull(); // not yet
    await fireEvent.press(await screen.findByRole('button', { name: 'Discard' }));

    expect(useSessionStore.getState().session).toBeNull();
    expect(mockReplace).toHaveBeenCalledWith(WORKOUTS_HREF);
  });

  it('does not show another account’s workout', async () => {
    useSessionStore.getState().start(createSession('someone-else', 'mon', day, Date.now()));
    await render(<WorkoutSessionScreen />);
    expect(await screen.findByText('No workout in progress')).toBeTruthy();
  });
});

describe('history', () => {
  it('shows an empty state before any workout is saved', async () => {
    useSessionsStore.getState().setSessions([]);
    await render(<HistoryScreen />);
    expect(await screen.findByText('No workouts yet')).toBeTruthy();
  });

  it('lists saved workouts and opens one', async () => {
    useSessionsStore.getState().setSessions([savedSession]);
    await render(<HistoryScreen />);

    await fireEvent.press(await screen.findByRole('button', { name: /Push Day/ }));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/workouts/history/[id]',
      params: { id: 'abc123' },
    });
    expect(screen.getByText('45 min')).toBeTruthy();
    expect(screen.getByText('400 kg')).toBeTruthy();
  });

  it('shows the summary of a workout, including sets that were not done', async () => {
    useSessionsStore.getState().setSessions([savedSession]);
    mockParams = { id: 'abc123' };
    await render(<HistoryDetailScreen />);

    expect(await screen.findByText('Set 1: 50 kg × 8')).toBeTruthy();
    expect(screen.getByText('Not done')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Delete workout' })).toBeTruthy();
    expect(screen.queryByText('Workout complete')).toBeNull();
  });

  it('celebrates right after finishing and offers Done instead of Delete', async () => {
    useSessionsStore.getState().setSessions([savedSession]);
    mockParams = { id: 'abc123', finished: '1' };
    await render(<HistoryDetailScreen />);

    expect(await screen.findByText('Workout complete')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Done' }));
    expect(mockReplace).toHaveBeenCalledWith(WORKOUTS_HREF);
  });

  it('says so when the workout does not exist', async () => {
    useSessionsStore.getState().setSessions([]);
    mockParams = { id: 'missing' };
    await render(<HistoryDetailScreen />);
    expect(await screen.findByText('Workout not found')).toBeTruthy();
  });
});
