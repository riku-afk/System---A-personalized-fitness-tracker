import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import HistoryDetailScreen from '@/app/(tabs)/workouts/history/[id]';
import HistoryScreen from '@/app/(tabs)/workouts/history/index';
import WorkoutSessionScreen from '@/app/(tabs)/workouts/session';
import { deleteSession, saveSession } from '@/features/sessions/api';
import { createSession, type Session } from '@/features/sessions/logic';
import type { PlanDay } from '@/lib/schemas';
import { WORKOUTS_HREF, shareHref } from '@/lib/routes';
import { showError, showInfo } from '@/lib/toast';
import { useOutboxStore } from '@/features/sync/outbox';
import { useAuthStore } from '@/store/auth';
import { useRewardStore } from '@/store/reward';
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
jest.mock('@/lib/toast', () => ({
  showSuccess: jest.fn(),
  showError: jest.fn(),
  showInfo: jest.fn(),
}));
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

const freshProfile = () => ({
  xp: 0,
  streak: { current: 0, best: 0, lastWorkoutDate: null },
  totals: { workouts: 0, sets: 0, volume: 0, seconds: 0 },
  achievements: {},
});

/** A save that succeeds and answers with the workout under the id it was saved with. */
const saveOk = () =>
  mockSave.mockImplementation(async (_uid, active) => ({ ...savedSession, id: active.id }));

/** A plan day with `n` exercises, for lists long enough to need pages. */
const longDay = (n: number): PlanDay => ({
  title: 'Long Day',
  restDay: false,
  exercises: Array.from({ length: n }, (_, i) => ({
    id: `ex${i}`,
    name: `Exercise ${i + 1}`,
    sets: 2,
    reps: 8,
    primaryMuscles: ['chest' as const],
    secondaryMuscles: [],
    order: i,
  })),
});

function startLongWorkout(n: number) {
  useSessionStore.getState().start(createSession('u1', 'mon', longDay(n), Date.now()));
}

function startWorkout() {
  useSessionStore.getState().start(createSession('u1', 'mon', day, Date.now()));
}

beforeEach(() => {
  jest.clearAllMocks();
  mockParams = {};
  useAuthStore.setState({ user: { uid: 'u1' } as never, profile: freshProfile() as never });
  useSessionStore.setState({ session: null });
  useOutboxStore.setState({ jobs: [] });
  useSessionsStore.getState().reset();
  useRewardStore.setState({ reward: null });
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
    expect(screen.getByRole('button', { name: 'Complete workout' })).toBeDisabled();
    expect(screen.queryByText('Rest timer')).toBeNull();
  });

  it('ticking a set updates the totals and starts the rest timer', async () => {
    startWorkout();
    await render(<WorkoutSessionScreen />);

    await fireEvent.press(await screen.findByRole('checkbox', { name: 'Bench Press set 1 done' }));

    // 50 kg x 8 reps
    expect(screen.getByLabelText('Sets: 1')).toBeTruthy();
    expect(screen.getByLabelText('Volume: 400 kg')).toBeTruthy();
    expect(screen.getByText('Rest timer')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Complete workout' })).not.toBeDisabled();

    await fireEvent.press(screen.getByRole('button', { name: 'Skip' }));
    expect(screen.queryByText('Rest timer')).toBeNull();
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
    saveOk();
    startWorkout();
    await render(<WorkoutSessionScreen />);

    await fireEvent.press(await screen.findByRole('checkbox', { name: 'Bench Press set 1 done' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Complete workout' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Complete and save' }));

    await waitFor(() => expect(mockSave).toHaveBeenCalledTimes(1));
    expect(mockSave.mock.calls[0][0]).toBe('u1');
    const id = mockSave.mock.calls[0][1].id;
    await waitFor(() =>
      expect(mockReplace).toHaveBeenCalledWith({
        pathname: '/workouts/history/[id]',
        params: { id, finished: '1' },
      }),
    );
    expect(useSessionStore.getState().session).toBeNull();
    expect(useSessionsStore.getState().sessions[0].id).toBe(id);
    // Firestore has it, so it no longer has to stay on the device.
    expect(useOutboxStore.getState().jobs).toEqual([]);
    expect(useSessionsStore.getState().pending).toEqual({});
  });

  it('works out the XP reward, saves it with the workout and shows it', async () => {
    saveOk();
    startWorkout();
    await render(<WorkoutSessionScreen />);

    await fireEvent.press(await screen.findByRole('checkbox', { name: 'Bench Press set 1 done' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Complete workout' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Complete and save' }));

    await waitFor(() => expect(mockSave).toHaveBeenCalledTimes(1));
    const reward = mockSave.mock.calls[0][2];
    // One set (10) plus the finish bonus (50); the plan was not completed.
    expect(reward?.breakdown.total).toBe(60);
    expect(reward?.patch?.xp).toBe(60);
    await waitFor(() => expect(useRewardStore.getState().reward).toBe(reward));
  });

  it('keeps the workout on the device and syncs it later when saving fails', async () => {
    mockSave.mockRejectedValue({ code: 'timeout' });
    startWorkout();
    await render(<WorkoutSessionScreen />);

    await fireEvent.press(await screen.findByRole('checkbox', { name: 'Bench Press set 1 done' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Complete workout' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Complete and save' }));

    await waitFor(() =>
      expect(showInfo).toHaveBeenCalledWith(
        expect.stringMatching(/on this device/),
        expect.anything(),
      ),
    );
    // Queued, not lost: persisted in the outbox and visible in history as waiting.
    const [job] = useOutboxStore.getState().jobs;
    expect(job).toMatchObject({ uid: 'u1', attempts: 1, lastError: 'timeout' });
    expect(job.session.exercises[0].sets[0].done).toBe(true);
    expect(useSessionsStore.getState().pending[job.id]).toBeDefined();
    expect(useSessionsStore.getState().sessions[0].id).toBe(job.id);
    expect(showError).not.toHaveBeenCalled();
    // No XP popup until the server has the workout.
    expect(useRewardStore.getState().reward).toBeNull();
    // The summary opens, saying the workout is only on this device.
    expect(mockReplace).toHaveBeenCalledWith({
      pathname: '/workouts/history/[id]',
      params: { id: job.id, finished: '1' },
    });
    expect(useSessionStore.getState().session).toBeNull();
  });

  describe('long workouts and completing exercises', () => {
    it('splits a long workout into pages of three exercises', async () => {
      startLongWorkout(7);
      await render(<WorkoutSessionScreen />);

      expect(await screen.findByText('Exercise 1')).toBeTruthy();
      expect(screen.getByText('Exercise 3')).toBeTruthy();
      expect(screen.queryByText('Exercise 4')).toBeNull();
      expect(screen.getByLabelText('Page 1 of 3')).toBeTruthy();

      await fireEvent.press(screen.getByRole('button', { name: 'Next page of exercises' }));
      expect(screen.getByText('Exercise 4')).toBeTruthy();
      expect(screen.queryByText('Exercise 1')).toBeNull();
      // The position still counts the whole workout.
      expect(screen.getByText('Exercise 4 of 7')).toBeTruthy();
    });

    it('needs no page controls for a short workout', async () => {
      startLongWorkout(3);
      await render(<WorkoutSessionScreen />);
      await screen.findByText('Exercise 1');
      expect(screen.queryByLabelText(/^Page /)).toBeNull();
    });

    it('cannot complete an exercise before a set is ticked', async () => {
      startWorkout();
      await render(<WorkoutSessionScreen />);
      expect(await screen.findByRole('button', { name: 'Complete Bench Press' })).toBeDisabled();

      await fireEvent.press(screen.getByRole('checkbox', { name: 'Bench Press set 1 done' }));
      expect(screen.getByRole('button', { name: 'Complete Bench Press' })).not.toBeDisabled();
    });

    it('takes a completed exercise out of the list and shows it under Completed', async () => {
      startWorkout();
      await render(<WorkoutSessionScreen />);

      await fireEvent.press(
        await screen.findByRole('checkbox', { name: 'Bench Press set 1 done' }),
      );
      await fireEvent.press(screen.getByRole('button', { name: 'Complete Bench Press' }));

      // Gone from the list of exercises to do (no more set rows), kept in the completed section.
      expect(screen.queryByRole('checkbox', { name: 'Bench Press set 1 done' })).toBeNull();
      expect(screen.getByText('Completed · 1')).toBeTruthy();
      expect(screen.getByText('1/2 sets · 400 kg')).toBeTruthy();
      expect(screen.getByText('Dips')).toBeTruthy();
      // What was logged still counts.
      expect(screen.getByLabelText('Sets: 1')).toBeTruthy();
      expect(useSessionStore.getState().session?.exercises[0].completed).toBe(true);
    });

    it('lets the user reopen a completed exercise', async () => {
      startWorkout();
      await render(<WorkoutSessionScreen />);
      await fireEvent.press(
        await screen.findByRole('checkbox', { name: 'Bench Press set 1 done' }),
      );
      await fireEvent.press(screen.getByRole('button', { name: 'Complete Bench Press' }));

      await fireEvent.press(screen.getByRole('button', { name: 'Reopen Bench Press' }));
      expect(screen.queryByText('Completed · 1')).toBeNull();
      expect(screen.getByRole('checkbox', { name: 'Bench Press set 1 done' })).toBeChecked();
    });

    it('pages through what is left as exercises are completed', async () => {
      startLongWorkout(4);
      await render(<WorkoutSessionScreen />);
      await fireEvent.press(await screen.findByRole('checkbox', { name: 'Exercise 1 set 1 done' }));
      await fireEvent.press(screen.getByRole('button', { name: 'Complete Exercise 1' }));

      // Three left: all on one page, no controls.
      expect(screen.getByText('Exercise 4')).toBeTruthy();
      expect(screen.queryByLabelText(/^Page /)).toBeNull();
    });

    it('has one Complete workout button, under the exercises, that finishes the workout', async () => {
      mockSave.mockImplementation(async (_uid, active) => ({ ...savedSession, id: active.id }));
      startWorkout();
      await render(<WorkoutSessionScreen />);
      await fireEvent.press(
        await screen.findByRole('checkbox', { name: 'Bench Press set 1 done' }),
      );

      expect(screen.getAllByRole('button', { name: 'Complete workout' })).toHaveLength(1);
      await fireEvent.press(screen.getByRole('button', { name: 'Complete workout' }));
      expect(await screen.findByText('Complete workout?')).toBeTruthy();
      await fireEvent.press(await screen.findByRole('button', { name: 'Complete and save' }));
      await waitFor(() => expect(mockSave).toHaveBeenCalledTimes(1));
    });

    it('says when every exercise is completed, and still offers to complete the workout', async () => {
      startWorkout();
      await render(<WorkoutSessionScreen />);
      for (const name of ['Bench Press', 'Dips']) {
        await fireEvent.press(await screen.findByRole('checkbox', { name: `${name} set 1 done` }));
        await fireEvent.press(screen.getByRole('button', { name: `Complete ${name}` }));
      }
      expect(screen.getByText('All exercises completed')).toBeTruthy();
      expect(screen.getByText('Completed · 2')).toBeTruthy();
      expect(screen.getByRole('button', { name: 'Complete workout' })).not.toBeDisabled();
    });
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

  it('pages the history ten workouts at a time', async () => {
    const many = Array.from({ length: 23 }, (_, i) => ({
      ...savedSession,
      id: `w${i}`,
      title: `Workout ${i}`,
    }));
    useSessionsStore.getState().setSessions(many);
    await render(<HistoryScreen />);

    expect(await screen.findByRole('button', { name: /^Workout 0,/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Workout 9,/ })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Workout 10,/ })).toBeNull();
    expect(screen.getByLabelText('Page 1 of 3')).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'Next page of workouts' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Next page of workouts' }));
    expect(screen.getByRole('button', { name: /^Workout 22,/ })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Workout 19,/ })).toBeNull();
    expect(screen.getByRole('button', { name: 'Next page of workouts' })).toBeDisabled();
  });

  it('shows no page controls for a short history', async () => {
    useSessionsStore.getState().setSessions([savedSession]);
    await render(<HistoryScreen />);
    await screen.findByRole('button', { name: /Push Day/ });
    expect(screen.queryByLabelText(/^Page /)).toBeNull();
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

  it('marks a workout that has not synced yet, in the list and in its summary', async () => {
    useSessionsStore.getState().addPending(savedSession);
    await render(<HistoryScreen />);
    expect(await screen.findByText(/waiting to sync/)).toBeTruthy();
    expect(screen.getByRole('button', { name: /waiting to sync$/ })).toBeTruthy();
    await screen.unmount();

    mockParams = { id: 'abc123' };
    await render(<HistoryDetailScreen />);
    expect(await screen.findByText('Waiting to sync')).toBeTruthy();
  });

  it('says on the summary after finishing that the workout is only on this device', async () => {
    useSessionsStore.getState().addPending({ ...savedSession, xpEarned: 0 });
    mockParams = { id: 'abc123', finished: '1' };
    await render(<HistoryDetailScreen />);
    expect(await screen.findByText('Saved on this device')).toBeTruthy();
    expect(screen.getByText(/XP is added then/)).toBeTruthy();
  });

  it('deleting a workout that never synced removes it from the queue, not from Firestore', async () => {
    useAuthStore.setState({ user: { uid: 'u1' } as never });
    const queued = createSession('u1', 'mon', day, Date.now());
    useOutboxStore.getState().enqueue({ id: 'abc123', uid: 'u1', session: queued, finishedAt: 1 });
    useSessionsStore.getState().addPending(savedSession);
    mockParams = { id: 'abc123' };
    await render(<HistoryDetailScreen />);

    await fireEvent.press(await screen.findByRole('button', { name: 'Delete workout' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Delete' }));

    await waitFor(() => expect(useOutboxStore.getState().jobs).toEqual([]));
    expect(useSessionsStore.getState().sessions).toEqual([]);
    expect(mockReplace).toHaveBeenCalled();
    expect(deleteSession).not.toHaveBeenCalled();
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

  it('opens the share screen from a workout, right after finishing and later', async () => {
    useSessionsStore.getState().setSessions([savedSession]);
    mockParams = { id: 'abc123', finished: '1' };
    await render(<HistoryDetailScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: 'Share workout' }));
    expect(mockPush).toHaveBeenLastCalledWith(shareHref('abc123'));
    await screen.unmount();

    mockParams = { id: 'abc123' };
    await render(<HistoryDetailScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: 'Share' }));
    expect(mockPush).toHaveBeenLastCalledWith(shareHref('abc123'));
  });

  it('says so when the workout does not exist', async () => {
    useSessionsStore.getState().setSessions([]);
    mockParams = { id: 'missing' };
    await render(<HistoryDetailScreen />);
    expect(await screen.findByText('Workout not found')).toBeTruthy();
  });
});
