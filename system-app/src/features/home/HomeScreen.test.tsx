import { fireEvent, render, screen } from '@testing-library/react-native';

import HomeScreen from '@/app/(tabs)/index';
import { emptyWeekPlan } from '@/features/plan/anatomy';
import { createSession, type Session } from '@/features/sessions/logic';
import type { PlanDay } from '@/lib/schemas';
import { PROGRESS_HREF, WORKOUTS_HREF } from '@/lib/routes';
import { useAuthStore } from '@/store/auth';
import { usePlanStore } from '@/store/plan';
import { useSessionStore } from '@/store/session';
import { useSessionsStore } from '@/store/sessions';

const mockPush = jest.fn();

jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush, replace: jest.fn() }) }));
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('@/lib/firebase', () => ({ auth: {}, db: {} }));
// Wednesday 16 Dec 2026, 09:30 local time. The week runs Mon 14 to Sun 20.
const NOW = new Date(2026, 11, 16, 9, 30).getTime();
const at = (day: number, hour = 18) => new Date(2026, 11, day, hour).getTime();

const training = (title: string, sets = 3): PlanDay => ({
  title,
  restDay: false,
  exercises: [
    {
      id: 'a',
      name: 'Bench Press',
      sets,
      reps: 8,
      primaryMuscles: ['chest'],
      secondaryMuscles: ['triceps'],
      order: 0,
    },
    {
      id: 'b',
      name: 'Dips',
      sets,
      reps: 10,
      primaryMuscles: ['triceps'],
      secondaryMuscles: [],
      order: 1,
    },
  ],
});

const saved = (startedAt: number, over: Partial<Session> = {}): Session => ({
  id: `s${startedAt}`,
  title: 'Push',
  dayOfWeek: 'mon',
  startedAt,
  endedAt: startedAt + 50 * 60 * 1000,
  totalVolume: 4000,
  totalSets: 12,
  xpEarned: 0,
  exercises: [
    {
      exerciseId: 'a',
      name: 'Bench Press',
      primaryMuscles: ['chest'],
      secondaryMuscles: ['triceps'],
      sets: [{ reps: 8, weight: 100, done: true }],
    },
  ],
  ...over,
});

function seed({
  plan = emptyWeekPlan(),
  sessions = [] as Session[],
  xp = 0,
}: { plan?: ReturnType<typeof emptyWeekPlan>; sessions?: Session[]; xp?: number } = {}) {
  useAuthStore.setState({
    user: { uid: 'u1' } as never,
    profile: { uid: 'u1', username: 'jane_doe', sex: 'female', xp, level: 1 } as never,
  });
  usePlanStore.getState().setPlan(plan);
  useSessionsStore.getState().setSessions(sessions);
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Date, 'now').mockReturnValue(NOW);
  useSessionStore.setState({ session: null });
  usePlanStore.getState().reset();
  useSessionsStore.getState().reset();
});

afterEach(() => jest.restoreAllMocks());

describe('Home: greeting and level', () => {
  it('greets the user by time of day with their name', async () => {
    seed();
    await render(<HomeScreen />);
    expect(screen.getByText('Morning, jane_doe.')).toBeTruthy();
  });

  it('shows level 1 in the header chip for a new account, and opens Progress from it', async () => {
    seed();
    await render(<HomeScreen />);
    expect(screen.getByText('Lv 1')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Level 1. Open progress' }));
    expect(mockPush).toHaveBeenCalledWith(PROGRESS_HREF);
  });

  it('levels up the chip from the XP total', async () => {
    seed({ xp: 150 });
    await render(<HomeScreen />);
    expect(screen.getByText('Lv 2')).toBeTruthy();
  });

  it('shows the streak, and the coin balance once Pip has hatched', async () => {
    seed();
    await render(<HomeScreen />);
    expect(screen.getByLabelText('0 day streak')).toBeTruthy();
    expect(screen.queryByLabelText(/coins\. Open Pip$/)).toBeNull();
  });
});

describe('Home: empty state for a new user', () => {
  it('welcomes them and points to the planner', async () => {
    seed();
    await render(<HomeScreen />);

    expect(screen.getByText('Welcome to System')).toBeTruthy();
    // Nothing to summarise yet: the week and coverage cards stay out of the way.
    expect(screen.queryByText('This week')).toBeNull();
    expect(screen.queryByText('Muscle coverage')).toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: 'Plan your week' }));
    expect(mockPush).toHaveBeenCalledWith(WORKOUTS_HREF);
  });

  it('does not show the welcome card once there is a plan', async () => {
    seed({ plan: { ...emptyWeekPlan(), wed: training('Push') } });
    await render(<HomeScreen />);
    expect(screen.queryByText('Welcome to System')).toBeNull();
  });

  it('does not flash the welcome card while data is still loading', async () => {
    useAuthStore.setState({
      user: { uid: 'u1' } as never,
      profile: { uid: 'u1', username: 'jane_doe', sex: 'female', xp: 0 } as never,
    });
    await render(<HomeScreen />);
    expect(screen.queryByText('Welcome to System')).toBeNull();
    expect(screen.getByLabelText('Loading your plan')).toBeTruthy();
  });
});

describe('Home: today card', () => {
  it("shows today's plan and starts it", async () => {
    seed({ plan: { ...emptyWeekPlan(), wed: training('Push Day') } });
    await render(<HomeScreen />);

    expect(screen.getByText('Today · Wednesday')).toBeTruthy();
    expect(screen.getByText('Push Day')).toBeTruthy();
    expect(screen.getByText('2 exercises · 6 sets · ~18 min')).toBeTruthy();
    expect(screen.getAllByText('Chest').length).toBeGreaterThan(0);

    await fireEvent.press(screen.getByRole('button', { name: 'Start workout' }));

    const started = useSessionStore.getState().session;
    expect(started).toMatchObject({ uid: 'u1', dayOfWeek: 'wed', title: 'Push Day' });
    expect(started?.exercises.map((e) => e.name)).toEqual(['Bench Press', 'Dips']);
    expect(mockPush).toHaveBeenCalledWith('/workouts/session');
  });

  it('previews the exercises before you start, and starts from the preview', async () => {
    seed({ plan: { ...emptyWeekPlan(), wed: training('Push Day') } });
    await render(<HomeScreen />);

    expect(screen.queryByText('Dips')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Preview exercises' }));
    expect(screen.getByLabelText('Bench Press. 3 × 8. Chest')).toBeTruthy();
    expect(screen.getByLabelText('Dips. 3 × 10. Triceps')).toBeTruthy();

    const starts = screen.getAllByRole('button', { name: 'Start workout' });
    await fireEvent.press(starts[starts.length - 1]);
    expect(useSessionStore.getState().session).toMatchObject({ dayOfWeek: 'wed' });
  });

  it('shows a rest day, and lets you train anyway', async () => {
    seed({
      plan: {
        ...emptyWeekPlan(),
        mon: training('Push'),
        wed: { title: 'Rest day', restDay: true, exercises: [] },
      },
    });
    await render(<HomeScreen />);

    expect(screen.getByText('Rest day')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Start a workout anyway' }));
    expect(useSessionStore.getState().session).toMatchObject({ dayOfWeek: 'wed', exercises: [] });
  });

  it('offers to plan an unplanned day', async () => {
    seed({ plan: { ...emptyWeekPlan(), mon: training('Push') } });
    await render(<HomeScreen />);

    expect(screen.getByText('Nothing planned')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Plan Wednesday' }));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/workouts/[day]', params: { day: 'wed' } });

    await fireEvent.press(screen.getByRole('button', { name: 'Start empty workout' }));
    expect(useSessionStore.getState().session).toMatchObject({ title: 'Workout', exercises: [] });
  });

  it('shows a workout in progress with a Resume button, and no second Start', async () => {
    seed({ plan: { ...emptyWeekPlan(), wed: training('Push Day') } });
    useSessionStore.getState().start(createSession('u1', 'wed', training('Push Day'), NOW));
    await render(<HomeScreen />);

    expect(screen.getByText('Workout in progress')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Start workout' })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Resume workout' }));
    expect(mockPush).toHaveBeenCalledWith('/workouts/session');
  });

  it('says so when today is already done, and opens that workout', async () => {
    const today = saved(at(16, 7), { id: 'today1' });
    seed({ plan: { ...emptyWeekPlan(), wed: training('Push Day') }, sessions: [today] });
    await render(<HomeScreen />);

    expect(screen.getByText('Done for today')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Start workout' })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'View workout' }));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/workouts/history/[id]',
      params: { id: 'today1' },
    });
  });
});

describe('Home: weekly stats', () => {
  const plan = {
    ...emptyWeekPlan(),
    mon: training('Push'),
    wed: training('Pull'),
    fri: training('Legs'),
  };

  it('summarises this week', async () => {
    seed({
      plan,
      sessions: [
        saved(at(15), { totalVolume: 4000, totalSets: 12 }),
        saved(at(16, 7), { totalVolume: 2500, totalSets: 8 }),
        saved(at(10), { totalVolume: 90000, totalSets: 90 }), // last week: ignored
      ],
    });
    await render(<HomeScreen />);

    expect(screen.getByLabelText('Workouts: 2 / 3')).toBeTruthy();
    expect(screen.getByLabelText('Sets: 20')).toBeTruthy();
    expect(screen.getByLabelText('Time trained: 1 h 40 min')).toBeTruthy();
    expect(screen.getByLabelText('Streak: 2 days')).toBeTruthy();
  });

  it('shows the sets done this week for the upper and lower body', async () => {
    const legs: Session['exercises'] = [
      {
        exerciseId: 'sq',
        name: 'Squat',
        primaryMuscles: ['quads'],
        secondaryMuscles: ['glutes'],
        sets: [
          { reps: 5, weight: 100, done: true },
          { reps: 5, weight: 100, done: true },
        ],
      },
    ];
    seed({
      plan,
      sessions: [
        saved(at(14)), // one chest set
        saved(at(16), { exercises: legs }),
        saved(at(10), { exercises: legs }), // last week: ignored
      ],
    });
    await render(<HomeScreen />);

    expect(screen.getByText('Resets on Monday.')).toBeTruthy();
    const split = screen.getByRole('image', { name: /^Sets this week\./ });
    expect(split.props.accessibilityLabel).toBe(
      'Sets this week. Upper body: 1 set, lower body: 2 sets',
    );
    expect(screen.queryByText(/No workouts logged yet this week/)).toBeNull();
  });

  it('says so before the first workout of the week', async () => {
    seed({ plan });
    await render(<HomeScreen />);
    expect(screen.getByText(/No workouts logged yet this week/)).toBeTruthy();
  });

  it('marks each day of the week as done, missed, today, planned or rest', async () => {
    seed({ plan, sessions: [saved(at(14))] });
    await render(<HomeScreen />);
    expect(screen.getByLabelText('Monday, done')).toBeTruthy();
    expect(screen.getByLabelText('Tuesday, rest')).toBeTruthy();
    expect(screen.getByLabelText('Wednesday, today, still to do')).toBeTruthy();
    expect(screen.getByLabelText('Friday, planned')).toBeTruthy();
  });

  it('starts the split at zero before any workout', async () => {
    seed({ plan });
    await render(<HomeScreen />);

    const split = screen.getByRole('image', { name: /^Sets this week\./ });
    expect(split.props.accessibilityLabel).toBe(
      'Sets this week. Upper body: 0 sets, lower body: 0 sets',
    );
  });

  it('ranks muscle groups by sets and names the ones still to train', async () => {
    seed({ plan, sessions: [saved(at(14))] });
    await render(<HomeScreen />);

    expect(screen.getByText('Muscle coverage')).toBeTruthy();
    expect(screen.getByLabelText('Chest: 1 set')).toBeTruthy();
    expect(screen.getByLabelText('Legs: not trained yet')).toBeTruthy();
    expect(
      screen.getByText(/Shoulders, Arms, Back, Core and Legs haven't been trained this week/),
    ).toBeTruthy();
  });
});
