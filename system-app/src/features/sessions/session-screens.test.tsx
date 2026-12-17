import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';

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
const mockBack = jest.fn();
let mockParams: Record<string, string> = {};

jest.mock('expo-router', () => ({
  useRouter: () => ({
    replace: mockReplace,
    push: mockPush,
    back: mockBack,
    canGoBack: () => true,
  }),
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
  fetchAllSessions: jest.fn(),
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
  /** The finish flow: the top bar's Finish opens a sheet with the totals. */
  const finishAndSave = async () => {
    await fireEvent.press(screen.getByRole('button', { name: 'Finish workout' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Finish and save' }));
  };

  it('says so when there is no workout in progress', async () => {
    await render(<WorkoutSessionScreen />);
    expect(await screen.findByText('No workout in progress')).toBeTruthy();
  });

  it('opens the first exercise and folds the rest up, with the title and totals on top', async () => {
    startWorkout();
    await render(<WorkoutSessionScreen />);

    expect(await screen.findByText('Bench Press')).toBeTruthy();
    expect(screen.getByText('Dips')).toBeTruthy();
    expect(screen.getByText('Push Day')).toBeTruthy();
    // Bench Press is open, Dips is folded.
    expect(screen.getByRole('checkbox', { name: 'Bench Press set 1 done' })).toBeTruthy();
    expect(screen.queryByRole('checkbox', { name: 'Dips set 1 done' })).toBeNull();
    expect(screen.getByLabelText('Sets: 0 of 3')).toBeTruthy();
    expect(screen.getByLabelText('Exercises: 0 of 2')).toBeTruthy();
    expect(screen.queryByText('Rest')).toBeNull();
  });

  it('keeps Finish and save disabled until a set is ticked', async () => {
    startWorkout();
    await render(<WorkoutSessionScreen />);

    await fireEvent.press(await screen.findByRole('button', { name: 'Finish workout' }));
    expect(await screen.findByText('Tick at least one set before you finish.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Finish and save' })).toBeDisabled();
  });

  it('ticking a set updates the totals and starts the rest timer', async () => {
    startWorkout();
    await render(<WorkoutSessionScreen />);

    await fireEvent.press(await screen.findByRole('checkbox', { name: 'Bench Press set 1 done' }));

    // 50 kg x 8 reps
    expect(screen.getByLabelText('Sets: 1 of 3')).toBeTruthy();
    expect(screen.getByLabelText('Volume: 400 kg')).toBeTruthy();
    expect(screen.getByText('Rest')).toBeTruthy();
    expect(screen.getByText('Next: set 2')).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'Skip' }));
    expect(screen.queryByText('Rest')).toBeNull();
  });

  it('starts the rest the user chose in Settings', async () => {
    startWorkout();
    useAuthStore.setState({
      profile: { ...freshProfile(), settings: { restSeconds: 150 } } as never,
    });
    await render(<WorkoutSessionScreen />);
    const before = Date.now();
    await fireEvent.press(await screen.findByRole('checkbox', { name: 'Bench Press set 1 done' }));

    const left = (useSessionStore.getState().session!.restEndsAt! - before) / 1000;
    expect(left).toBeGreaterThan(148);
    expect(left).toBeLessThanOrEqual(151);
  });

  it('shortens and extends the rest in 15 second steps', async () => {
    startWorkout();
    await render(<WorkoutSessionScreen />);
    await fireEvent.press(await screen.findByRole('checkbox', { name: 'Bench Press set 1 done' }));

    const left = () => useSessionStore.getState().session!.restEndsAt!;
    const before = left();
    await fireEvent.press(screen.getByRole('button', { name: 'Add 15 seconds of rest' }));
    expect(left() - before).toBeGreaterThan(14_000);
    await fireEvent.press(screen.getByRole('button', { name: 'Shorten rest by 15 seconds' }));
    expect(Math.abs(left() - before)).toBeLessThan(2_000);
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

  it('shows what the exercise was last time in the Previous column', async () => {
    useSessionsStore.getState().setSessions([savedSession]);
    startWorkout();
    await render(<WorkoutSessionScreen />);

    // The saved bench press has one done set (50 kg x 8); the second set has no history.
    expect(await screen.findByLabelText('Last time 50 × 8')).toBeTruthy();
    expect(screen.getAllByLabelText('No previous set')).toHaveLength(1);
  });

  it('adds and removes sets, and skips and restores an exercise', async () => {
    startWorkout();
    await render(<WorkoutSessionScreen />);

    await fireEvent.press(await screen.findByRole('button', { name: 'Add set to Bench Press' }));
    expect(useSessionStore.getState().session?.exercises[0].sets).toHaveLength(3);

    await fireEvent.press(screen.getByRole('button', { name: 'Remove Bench Press set 3' }));
    expect(useSessionStore.getState().session?.exercises[0].sets).toHaveLength(2);

    // Dips is folded: open it to reach Skip.
    await fireEvent.press(screen.getByRole('button', { name: /^Dips,/ }));
    await fireEvent.press(screen.getByRole('button', { name: 'Skip Dips' }));
    expect(useSessionStore.getState().session?.exercises[1].skipped).toBe(true);

    await fireEvent.press(screen.getByRole('button', { name: 'Restore Dips' }));
    expect(useSessionStore.getState().session?.exercises[1].skipped).toBe(false);
  });

  it('will not tick a weighted lift at 0 kg, and asks for the weight first', async () => {
    const weighted: PlanDay = {
      title: 'Chest',
      restDay: false,
      exercises: [
        {
          id: 'x',
          name: 'Barbell Bench Press',
          sets: 2,
          reps: 8,
          primaryMuscles: ['chest'],
          secondaryMuscles: [],
          order: 0,
        },
      ],
    };
    useSessionStore.getState().start(createSession('u1', 'mon', weighted, Date.now()));
    await render(<WorkoutSessionScreen />);

    const tick = await screen.findByRole('checkbox', { name: 'Barbell Bench Press set 1 done' });
    await fireEvent.press(tick);
    expect(showError).toHaveBeenCalledWith(
      'Add the weight first',
      'Enter the kg for Barbell Bench Press set 1, then tick it.',
    );
    expect(useSessionStore.getState().session?.exercises[0].sets[0].done).toBe(false);
    expect(screen.queryByText('Rest')).toBeNull();

    await fireEvent.changeText(
      screen.getByLabelText('Barbell Bench Press set 1 weight in kilograms'),
      '40',
    );
    await fireEvent.press(tick);
    expect(useSessionStore.getState().session?.exercises[0].sets[0].done).toBe(true);
  });

  it('lets bodyweight exercises be ticked without a weight', async () => {
    const bodyweight: PlanDay = {
      title: 'Core',
      restDay: false,
      exercises: [
        {
          id: 'y',
          name: 'Push-Up',
          sets: 2,
          reps: 12,
          primaryMuscles: ['chest'],
          secondaryMuscles: [],
          order: 0,
        },
      ],
    };
    useSessionStore.getState().start(createSession('u1', 'mon', bodyweight, Date.now()));
    await render(<WorkoutSessionScreen />);

    await fireEvent.press(await screen.findByRole('checkbox', { name: 'Push-Up set 1 done' }));
    expect(useSessionStore.getState().session?.exercises[0].sets[0].done).toBe(true);
    expect(showError).not.toHaveBeenCalled();
  });

  it('folds an exercise once every set is ticked and opens the next one', async () => {
    jest.useFakeTimers();
    try {
      startWorkout();
      await render(<WorkoutSessionScreen />);
      await fireEvent.press(
        await screen.findByRole('checkbox', { name: 'Bench Press set 1 done' }),
      );
      await fireEvent.press(screen.getByRole('checkbox', { name: 'Bench Press set 2 done' }));

      // Still open for a moment, so the tick is seen.
      expect(screen.getByRole('checkbox', { name: 'Bench Press set 2 done' })).toBeTruthy();
      await act(async () => {
        jest.advanceTimersByTime(700);
      });

      expect(screen.queryByRole('checkbox', { name: 'Bench Press set 1 done' })).toBeNull();
      expect(screen.getByRole('checkbox', { name: 'Dips set 1 done' })).toBeTruthy();
      expect(screen.getByLabelText('Exercises: 1 of 2')).toBeTruthy();
      // The folded exercise says what was logged and opens again with a tap.
      expect(screen.getByText('2 sets · 800 kg')).toBeTruthy();
      await fireEvent.press(screen.getByRole('button', { name: /^Bench Press,/ }));
      expect(screen.getByRole('checkbox', { name: 'Bench Press set 1 done' })).toBeChecked();
    } finally {
      jest.useRealTimers();
    }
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

  it('warns about unticked sets before finishing', async () => {
    startWorkout();
    await render(<WorkoutSessionScreen />);
    await fireEvent.press(await screen.findByRole('checkbox', { name: 'Bench Press set 1 done' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Finish workout' }));

    expect(await screen.findByText('2 unticked sets won’t be counted.')).toBeTruthy();
    expect(screen.getByLabelText('Sets: 1')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Keep going' }));
    expect(useSessionStore.getState().session).not.toBeNull();
  });

  it('finishes: saves the workout, opens its summary and clears the in-progress workout', async () => {
    saveOk();
    startWorkout();
    await render(<WorkoutSessionScreen />);

    await fireEvent.press(await screen.findByRole('checkbox', { name: 'Bench Press set 1 done' }));
    await finishAndSave();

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
    await finishAndSave();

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
    await finishAndSave();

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

  it('lists a long workout in one scrolling list, with only one exercise open', async () => {
    startLongWorkout(7);
    await render(<WorkoutSessionScreen />);

    expect(await screen.findByText('Exercise 1')).toBeTruthy();
    expect(screen.getByText('Exercise 7')).toBeTruthy();
    expect(screen.queryByLabelText(/^Page /)).toBeNull();
    expect(screen.getAllByRole('checkbox')).toHaveLength(2);
  });

  it('says when every exercise is done, and Finish still works', async () => {
    jest.useFakeTimers();
    try {
      startWorkout();
      await render(<WorkoutSessionScreen />);
      for (const [name, sets] of [
        ['Bench Press', 2],
        ['Dips', 1],
      ] as const) {
        if (name === 'Dips') await fireEvent.press(screen.getByRole('button', { name: /^Dips,/ }));
        for (let n = 1; n <= sets; n++) {
          await fireEvent.press(
            await screen.findByRole('checkbox', { name: `${name} set ${n} done` }),
          );
        }
      }
      await act(async () => {
        jest.advanceTimersByTime(700);
      });
      expect(screen.getByText('All exercises done')).toBeTruthy();
      expect(screen.getByLabelText('Exercises: 2 of 2')).toBeTruthy();
    } finally {
      jest.useRealTimers();
    }
  });

  it('minimises back to where it was opened from', async () => {
    startWorkout();
    await render(<WorkoutSessionScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: 'Minimise workout' }));
    expect(mockBack).toHaveBeenCalled();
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

  it('lists five workouts at a time instead of one long page', async () => {
    const many = Array.from({ length: 23 }, (_, i) => ({
      ...savedSession,
      id: `w${i}`,
      title: `Workout ${i}`,
    }));
    useSessionsStore.getState().setSessions(many);
    await render(<HistoryScreen />);

    expect(await screen.findByRole('button', { name: /^Workout 0,/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Workout 4,/ })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Workout 5,/ })).toBeNull();
    expect(screen.getByLabelText('Workouts, 23 in total')).toBeTruthy();
    expect(screen.queryByLabelText(/^Page /)).toBeNull();
  });

  it('adds up the history in a summary card', async () => {
    const second = { ...savedSession, id: 'w2', totalSets: 3, totalVolume: 1000 };
    useSessionsStore.getState().setSessions([savedSession, second]);
    await render(<HistoryScreen />);

    expect(await screen.findByLabelText('Workouts: 2')).toBeTruthy();
    expect(screen.getByLabelText('Sets: 4')).toBeTruthy();
    expect(screen.getByLabelText('Volume: 1,400 kg')).toBeTruthy();
    // Two workouts of 45 minutes each.
    expect(screen.getByLabelText('Time: 1 h 30 min')).toBeTruthy();
  });

  it('lists saved workouts and opens one', async () => {
    useSessionsStore.getState().setSessions([savedSession]);
    await render(<HistoryScreen />);

    await fireEvent.press(await screen.findByRole('button', { name: /Push Day/ }));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/workouts/history/[id]',
      params: { id: 'abc123' },
    });
    expect(screen.getByText('45 min · 1 set · 400 kg')).toBeTruthy();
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

    // One summary line per exercise; the sets show once it is opened.
    expect(await screen.findByText('1/2 sets · 400 kg')).toBeTruthy();
    expect(screen.queryByText('Set 1: 50 kg × 8')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Bench Press, 1/2 sets · 400 kg' }));
    expect(screen.getByText('Set 1: 50 kg × 8')).toBeTruthy();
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
