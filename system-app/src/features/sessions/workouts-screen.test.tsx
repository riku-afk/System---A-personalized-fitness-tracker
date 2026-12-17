import { fireEvent, render, screen } from '@testing-library/react-native';

import WorkoutsScreen from '@/app/(tabs)/workouts/index';
import { MissingWeightsSheet } from '@/features/sessions/components/MissingWeightsSheet';
import { MiniWorkoutBar } from '@/features/sessions/components/MiniWorkoutBar';
import { emptyWeekPlan } from '@/features/plan/anatomy';
import { weekDates } from '@/features/plan/components/WeekStrip';
import { createSession } from '@/features/sessions/logic';
import type { PlanDay } from '@/lib/schemas';
import { useAuthStore } from '@/store/auth';
import { usePlanStore } from '@/store/plan';
import { useSessionStore } from '@/store/session';
import { useStartPromptStore } from '@/store/startPrompt';
import { useTabBarStore } from '@/store/tabBar';

const mockPush = jest.fn();
let mockSegments: string[] = ['(tabs)', 'workouts'];

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, replace: jest.fn() }),
  useSegments: () => mockSegments,
}));
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('@/lib/firebase', () => ({ auth: {}, db: {} }));

// Wednesday 16 Dec 2026. The week runs Mon 14 to Sun 20.
const WED = new Date(2026, 11, 16, 9, 30);

const push: PlanDay = {
  title: 'Push',
  restDay: false,
  exercises: [
    {
      id: 'bench',
      name: 'Bench Press',
      sets: 4,
      reps: 8,
      targetWeight: 60,
      primaryMuscles: ['chest'],
      secondaryMuscles: ['triceps'],
      order: 0,
    },
    {
      id: 'ohp',
      name: 'Overhead Press',
      sets: 3,
      reps: 10,
      targetWeight: 40,
      primaryMuscles: ['front-delts'],
      secondaryMuscles: [],
      order: 1,
    },
  ],
};

beforeEach(() => {
  jest.clearAllMocks();
  jest.useFakeTimers({ now: WED, doNotFake: ['setImmediate', 'nextTick'] });
  mockSegments = ['(tabs)', 'workouts'];
  useAuthStore.setState({ user: { uid: 'u1' } as never, profile: null });
  useSessionStore.setState({ session: null });
  useTabBarStore.setState({ height: 0, dockHeight: 0 });
  useStartPromptStore.setState({ prompt: null });
  usePlanStore.setState({
    plan: {
      ...emptyWeekPlan(),
      mon: push,
      wed: push,
      thu: { title: 'Rest', restDay: true, exercises: [] },
    },
    loaded: true,
    error: null,
  });
});

afterEach(() => {
  jest.useRealTimers();
});

describe('weekDates', () => {
  it('lists the dates of the week, Monday first', () => {
    expect(weekDates(WED)).toEqual([14, 15, 16, 17, 18, 19, 20]);
    // A Sunday belongs to the week that started the Monday before.
    expect(weekDates(new Date(2026, 11, 20))).toEqual([14, 15, 16, 17, 18, 19, 20]);
    // Across a month end.
    expect(weekDates(new Date(2026, 11, 31))).toEqual([28, 29, 30, 31, 1, 2, 3]);
  });
});

describe('Workouts screen', () => {
  it('opens on today, with the date numbers, the day summary and a Start button', async () => {
    await render(<WorkoutsScreen />);

    expect(screen.getByRole('tab', { name: 'Wednesday, today, Push' })).toBeSelected();
    expect(screen.getByText('16')).toBeTruthy();
    expect(screen.getByText('Wednesday · Push')).toBeTruthy();
    expect(screen.getByText('2 exercises · 7 sets · ~21 min')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Start workout' })).toBeTruthy();
  });

  it('lists the exercises right on the screen, not in a scrolling box', async () => {
    await render(<WorkoutsScreen />);

    expect(screen.getByLabelText('Exercises, 2 in total')).toBeTruthy();
    expect(screen.getByLabelText('Bench Press. 4 × 8 · 60 kg · Chest · Triceps')).toBeTruthy();
    expect(screen.getByLabelText('Overhead Press. 3 × 10 · 40 kg · Front delts')).toBeTruthy();
  });

  it('shows five exercises at a time and loads more as the list is scrolled', async () => {
    const many: PlanDay = {
      title: 'Chest',
      restDay: false,
      exercises: Array.from({ length: 12 }, (_, i) => ({
        id: `e${i}`,
        name: `Move ${i + 1}`,
        sets: 3,
        reps: 10,
        primaryMuscles: ['chest' as const],
        secondaryMuscles: [],
        order: i,
      })),
    };
    usePlanStore.setState({ plan: { ...emptyWeekPlan(), wed: many } });
    await render(<WorkoutsScreen />);

    expect(screen.getByText('Move 5')).toBeTruthy();
    expect(screen.queryByText('Move 6')).toBeNull();
    expect(screen.getByLabelText('Exercises, 12 in total')).toBeTruthy();
  });

  it('starts the day’s workout', async () => {
    await render(<WorkoutsScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Start workout' }));

    const session = useSessionStore.getState().session;
    expect(session?.title).toBe('Push');
    expect(session?.exercises).toHaveLength(2);
    expect(mockPush).toHaveBeenCalledWith('/workouts/session');
  });

  it('offers Resume instead of Start while a workout is running', async () => {
    useSessionStore.getState().start(createSession('u1', 'wed', push, Date.now()));
    await render(<WorkoutsScreen />);

    expect(screen.queryByRole('button', { name: 'Start workout' })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Resume workout' }));
    expect(mockPush).toHaveBeenCalledWith('/workouts/session');
  });

  it('shows a rest day with the option to start an empty workout', async () => {
    await render(<WorkoutsScreen />);
    await fireEvent.press(screen.getByRole('tab', { name: 'Thursday, rest day' }));

    expect(screen.getByText('Thursday: Rest day')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Start empty workout' }));
    expect(useSessionStore.getState().session?.exercises).toHaveLength(0);
  });

  it('says nothing is planned on an empty day', async () => {
    await render(<WorkoutsScreen />);
    await fireEvent.press(screen.getByRole('tab', { name: 'Friday, nothing planned' }));
    expect(screen.getByText('Nothing planned yet.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Plan Friday' })).toBeTruthy();
  });

  it('shows the muscle focus and opens the week coverage sheet', async () => {
    await render(<WorkoutsScreen />);

    expect(screen.getByText('Muscle focus')).toBeTruthy();
    expect(screen.getAllByText('Chest').length).toBeGreaterThan(0);

    await fireEvent.press(screen.getByRole('button', { name: 'Week coverage' }));
    expect(await screen.findByText('Not trained this week')).toBeTruthy();
    expect(screen.getByText('Chest ×2')).toBeTruthy();
  });
});

describe('Mini workout bar', () => {
  const running = () =>
    useSessionStore.getState().start(createSession('u1', 'wed', push, Date.now()));

  it('stays away when no workout is running', async () => {
    useTabBarStore.setState({ height: 80 });
    await render(<MiniWorkoutBar />);
    expect(screen.queryByRole('button', { name: /^Resume/ })).toBeNull();
    expect(useTabBarStore.getState().dockHeight).toBe(0);
  });

  it('shows the title, the clock and the sets done, and reopens the workout', async () => {
    running();
    useTabBarStore.setState({ height: 80 });
    await render(<MiniWorkoutBar />);

    expect(screen.getByText('Push')).toBeTruthy();
    expect(screen.getByText('0:00 · 0/7 sets')).toBeTruthy();
    // Screens make room for it above the tab bar.
    expect(useTabBarStore.getState().dockHeight).toBeGreaterThan(0);

    await fireEvent.press(screen.getByRole('button', { name: 'Resume Push workout' }));
    expect(mockPush).toHaveBeenCalledWith('/workouts/session');
  });

  it('is hidden on the workout screen itself and when the tab bar is hidden', async () => {
    running();
    mockSegments = ['(tabs)', 'workouts', 'session'];
    useTabBarStore.setState({ height: 80 });
    const { rerender } = await render(<MiniWorkoutBar />);
    expect(screen.queryByRole('button', { name: /^Resume/ })).toBeNull();
    expect(useTabBarStore.getState().dockHeight).toBe(0);

    mockSegments = ['(tabs)', 'progress'];
    useTabBarStore.setState({ height: 0 });
    await rerender(<MiniWorkoutBar />);
    expect(screen.queryByRole('button', { name: /^Resume/ })).toBeNull();
  });
});

describe('starting a workout with no weights set', () => {
  /** Library exercises that are lifted with weight, planned without a kg. */
  const bare: PlanDay = {
    title: 'Chest',
    restDay: false,
    exercises: [
      { ...push.exercises[0], id: 'a', name: 'Barbell Bench Press', targetWeight: undefined },
      { ...push.exercises[1], id: 'b', name: 'Dumbbell Fly', targetWeight: undefined },
      { ...push.exercises[1], id: 'c', name: 'Push-Up', targetWeight: undefined, order: 2 },
    ],
  };

  const open = async () => {
    usePlanStore.setState({ plan: { ...emptyWeekPlan(), wed: bare } });
    await render(
      <>
        <WorkoutsScreen />
        <MissingWeightsSheet />
      </>,
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Start workout' }));
  };

  it('asks for the weights first, naming the exercises, and does not start', async () => {
    await open();

    expect(await screen.findByText('Set your weights first')).toBeTruthy();
    // Push-Up is bodyweight, so it is not listed.
    expect(
      screen.getByText(
        'Barbell Bench Press and Dumbbell Fly have no weight yet, so their sets would be logged at 0 kg.',
      ),
    ).toBeTruthy();
    expect(useSessionStore.getState().session).toBeNull();
    expect(mockPush).not.toHaveBeenCalled();
  });

  it('sends the user to the day’s plan to set them', async () => {
    await open();
    await fireEvent.press(await screen.findByRole('button', { name: 'Set weights' }));

    expect(mockPush).toHaveBeenCalledWith({ pathname: '/workouts/[day]', params: { day: 'wed' } });
    expect(useSessionStore.getState().session).toBeNull();
    expect(useStartPromptStore.getState().prompt).toBeNull();
  });

  it('still lets the user start anyway', async () => {
    await open();
    await fireEvent.press(await screen.findByRole('button', { name: 'Start anyway' }));

    expect(useSessionStore.getState().session?.exercises).toHaveLength(3);
    expect(mockPush).toHaveBeenCalledWith('/workouts/session');
  });

  it('starts straight away once every weighted exercise has a weight', async () => {
    usePlanStore.setState({
      plan: {
        ...emptyWeekPlan(),
        wed: {
          ...bare,
          exercises: bare.exercises.map((e) => ({ ...e, targetWeight: 20 })),
        },
      },
    });
    await render(<WorkoutsScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Start workout' }));
    expect(useSessionStore.getState().session).not.toBeNull();
  });
});
