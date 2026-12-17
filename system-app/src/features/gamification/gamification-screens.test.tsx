import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';

import ProgressScreen from '@/app/(tabs)/progress';
import { RewardModal } from '@/features/gamification/components/RewardModal';
import type { Reward } from '@/features/gamification/award';
import { ACHIEVEMENTS } from '@/features/gamification/achievements';
import { emptyWeekPlan } from '@/features/plan/anatomy';
import { useAuthStore } from '@/store/auth';
import { usePlanStore } from '@/store/plan';
import { useRewardStore } from '@/store/reward';
import { useSessionsStore } from '@/store/sessions';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('@/lib/firebase', () => ({ auth: {}, db: {} }));

const firstWorkout = ACHIEVEMENTS.find((a) => a.id === 'first-workout')!;

const reward = (over: Partial<Reward> = {}): Reward => ({
  breakdown: {
    sets: 3,
    setsXp: 30,
    sessionBonus: 50,
    planBonus: 25,
    hitAllPlanned: true,
    subtotal: 105,
    streakDays: 2,
    streakPercent: 20,
    streakBonus: 21,
    total: 126,
  },
  rewarded: true,
  coinsEarned: 0,
  xpBefore: 0,
  xpAfter: 126,
  levelBefore: 1,
  levelAfter: 1,
  leveledUp: false,
  unlocked: [],
  patch: {
    xp: 126,
    level: 1,
    coins: 0,
    lastRewardDay: 20261216,
    streak: { current: 3, best: 3, lastWorkoutDate: '2026-12-16' },
    totals: { workouts: 1, sets: 3, volume: 0, seconds: 0 },
    achievements: {},
  },
  ...over,
});

beforeEach(() => useRewardStore.setState({ reward: null }));

describe('RewardModal', () => {
  beforeEach(() => {
    // No count-up or ripples: the numbers are final straight away.
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
  });

  it('renders nothing without a reward', async () => {
    await render(<RewardModal />);
    expect(screen.queryByText('Workout saved')).toBeNull();
  });

  it('shows the XP earned with its breakdown and dismisses with Continue', async () => {
    useRewardStore.setState({ reward: reward() });
    await render(<RewardModal />);

    expect(await screen.findByLabelText('126 experience points earned')).toBeTruthy();
    await waitFor(() => expect(screen.getByText('+126')).toBeTruthy());
    expect(screen.getByText('Workout complete.')).toBeTruthy();
    expect(screen.getByText('3 sets × 10')).toBeTruthy();
    expect(screen.getByText('Workout finished')).toBeTruthy();
    expect(screen.getByText('Every planned exercise done')).toBeTruthy();
    expect(screen.getByText('2-day streak (+20%)')).toBeTruthy();
    expect(screen.getByText('+21')).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'Continue' }));
    expect(useRewardStore.getState().reward).toBeNull();
  });

  it('shows where the user is in the level, and the streak and coins earned', async () => {
    useRewardStore.setState({ reward: reward({ coinsEarned: 40 }) });
    await render(<RewardModal />);

    // 126 XP: level 1 costs 100, so 26 of the 283 that level 2 costs.
    expect(await screen.findByText('Level 2')).toBeTruthy();
    expect(screen.getByText('26 / 283 XP')).toBeTruthy();
    expect(screen.getByText('257 to level 3')).toBeTruthy();
    expect(screen.getByLabelText('40 coins earned for Pip')).toBeTruthy();
    expect(screen.getByLabelText('3 days Streak')).toBeTruthy();
  });

  it('leaves out bonuses that were not earned', async () => {
    useRewardStore.setState({
      reward: reward({
        breakdown: {
          ...reward().breakdown,
          planBonus: 0,
          streakBonus: 0,
          streakPercent: 0,
          streakDays: 0,
        },
      }),
    });
    await render(<RewardModal />);
    await screen.findByText('Workout saved');
    expect(screen.queryByText('Every planned exercise done')).toBeNull();
    expect(screen.queryByText(/-day streak/)).toBeNull();
  });

  it('lists badges unlocked', async () => {
    useRewardStore.setState({ reward: reward({ unlocked: [firstWorkout] }) });
    await render(<RewardModal />);
    expect(await screen.findByText('Badge unlocked')).toBeTruthy();
    expect(screen.getByText(firstWorkout.name)).toBeTruthy();
  });

  it('says so on the same screen when the workout leveled the user up', async () => {
    useRewardStore.setState({
      reward: reward({ leveledUp: true, levelBefore: 1, levelAfter: 2, xpAfter: 140 }),
    });
    await render(<RewardModal />);

    expect(await screen.findByText('Level up · Level 2')).toBeTruthy();
    expect(screen.getByText('40 / 283 XP')).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'Continue' }));
    expect(useRewardStore.getState().reward).toBeNull();
  });
});

describe('Progress screen', () => {
  const profile = (over: Record<string, unknown> = {}) =>
    ({
      xp: 150,
      level: 2,
      streak: { current: 1, best: 4, lastWorkoutDate: '2026-12-16' },
      totals: { workouts: 12, sets: 90, volume: 10_000, seconds: 18_000 },
      achievements: { 'first-workout': '2026-12-01', 'workouts-10': '2026-12-10' },
      ...over,
    }) as never;

  beforeEach(() => {
    usePlanStore.setState({ plan: emptyWeekPlan(), loaded: true });
    useSessionsStore.getState().reset();
  });

  it('shows level, character stats, quests, the weekly chart and the closest badges', async () => {
    useAuthStore.setState({ profile: profile() });
    await render(<ProgressScreen />);

    expect(await screen.findByRole('header', { name: 'Level 2' })).toBeTruthy();
    expect(screen.getByText('50 / 283 XP')).toBeTruthy();
    expect(screen.getByLabelText(/^Strength: 20\./)).toBeTruthy();
    expect(screen.getByLabelText(/^Endurance: /)).toBeTruthy();
    expect(screen.getByLabelText(/^Consistency: /)).toBeTruthy();

    expect(screen.getByText('Log a workout today')).toBeTruthy();
    expect(screen.getByText('Train every muscle group')).toBeTruthy();

    expect(screen.getByText('Sets per week')).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'This week: 0 sets' })).toBeTruthy();

    // Only the three nearest unearned badges show here, Hundred Sets (90/100) first.
    expect(screen.getByLabelText(/^Hundred Sets\. .* 90 of 100$/)).toBeTruthy();
    expect(screen.queryByLabelText(/^First Steps\./)).toBeNull();
    expect(screen.queryByLabelText(/^Early Bird\./)).toBeNull();
  });

  it('draws the last eight weeks of sets and lets you pick a week', async () => {
    useAuthStore.setState({ profile: profile() });
    jest.spyOn(Date, 'now').mockReturnValue(new Date(2026, 11, 16, 9).getTime());
    const at = (day: number) => new Date(2026, 11, day, 18).getTime();
    useSessionsStore.getState().setSessions([
      {
        id: 'a',
        title: 'Push',
        dayOfWeek: 'mon',
        startedAt: at(15),
        endedAt: at(15) + 3_600_000,
        totalVolume: 0,
        totalSets: 12,
        xpEarned: 0,
        exercises: [],
      },
      {
        id: 'b',
        title: 'Push',
        dayOfWeek: 'mon',
        startedAt: at(8),
        endedAt: at(8) + 3_600_000,
        totalVolume: 0,
        totalSets: 20,
        xpEarned: 0,
        exercises: [],
      },
    ]);
    await render(<ProgressScreen />);

    expect(screen.getByRole('radio', { name: 'This week: 12 sets' })).toBeTruthy();
    const lastWeek = screen.getByRole('radio', { name: 'Week of 7 Dec: 20 sets' });
    await fireEvent.press(lastWeek);
    expect(screen.getByText(/week of 7 Dec/)).toBeTruthy();
    jest.restoreAllMocks();
  });

  it('opens every badge in the Badges tab, earned first and newest first', async () => {
    useAuthStore.setState({
      profile: profile({
        achievements: {
          'first-workout': '2026-12-01',
          'workouts-10': '2026-12-10',
          'volume-10t': '2026-12-12',
          'streak-3': '2026-12-05',
        },
      }),
    });
    await render(<ProgressScreen />);
    await fireEvent.press(
      await screen.findByRole('radio', { name: `Badges 4/${ACHIEVEMENTS.length}` }),
    );

    expect(screen.getByLabelText(`4 of ${ACHIEVEMENTS.length} badges earned`)).toBeTruthy();
    const tiles = screen.getAllByRole('button', {
      name: /\. (Earned [A-Z]|\d+ of |Not earned yet)/,
    });
    expect(tiles).toHaveLength(ACHIEVEMENTS.length);
    expect(tiles[0].props.accessibilityLabel).toMatch(/^Ten Tonnes\..* Earned /);
    expect(tiles[1].props.accessibilityLabel).toMatch(/^Getting Serious\..* Earned /);
    expect(tiles[2].props.accessibilityLabel).toMatch(/^On a Roll\..* Earned /);
    expect(tiles[3].props.accessibilityLabel).toMatch(/^First Steps\..* Earned /);
    // Badges still to earn follow, the nearest to done first.
    expect(tiles[4].props.accessibilityLabel).toMatch(/^Hundred Sets\./);
    // No level or quest content in this tab.
    expect(screen.queryByText('Quests')).toBeNull();

    await fireEvent.press(screen.getByRole('radio', { name: /^Overview/ }));
    expect(screen.getByText('Quests')).toBeTruthy();
  });

  it('filters the badges, and shows the detail of one', async () => {
    useAuthStore.setState({ profile: profile() });
    await render(<ProgressScreen />);
    await fireEvent.press(await screen.findByRole('radio', { name: /^Badges/ }));

    await fireEvent.press(screen.getByRole('button', { name: 'Earned' }));
    expect(screen.getAllByRole('button', { name: /\. Earned [A-Z]/ })).toHaveLength(2);
    expect(screen.queryByLabelText(/^Hundred Sets\./)).toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: 'In progress' }));
    await fireEvent.press(screen.getByLabelText(/^Hundred Sets\./));
    expect(screen.getByText('90 / 100')).toBeTruthy();
    expect(screen.getByText('Complete 100 sets.')).toBeTruthy();
  });

  it('says so when every badge is earned', async () => {
    useAuthStore.setState({
      profile: profile({
        achievements: Object.fromEntries(ACHIEVEMENTS.map((a) => [a.id, '2026-12-01'])),
      }),
    });
    await render(<ProgressScreen />);
    expect(await screen.findByText('Every badge you can work towards is earned.')).toBeTruthy();

    await fireEvent.press(screen.getByRole('radio', { name: /^Badges/ }));
    await fireEvent.press(screen.getByRole('button', { name: 'In progress' }));
    expect(screen.getByText('Every badge earned')).toBeTruthy();
  });

  it('works for a brand-new profile', async () => {
    useAuthStore.setState({
      profile: profile({
        xp: 0,
        level: 1,
        streak: { current: 0, best: 0, lastWorkoutDate: null },
        totals: { workouts: 0, sets: 0, volume: 0, seconds: 0 },
        achievements: {},
      }),
    });
    await render(<ProgressScreen />);
    expect(await screen.findByRole('header', { name: 'Level 1' })).toBeTruthy();
    expect(screen.getByLabelText(/^Strength: 0\./)).toBeTruthy();

    await fireEvent.press(screen.getByRole('radio', { name: /^Badges/ }));
    await fireEvent.press(screen.getByRole('button', { name: 'Earned' }));
    expect(screen.getByText('No achievements yet')).toBeTruthy();
  });
});
