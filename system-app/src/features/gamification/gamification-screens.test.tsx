import { fireEvent, render, screen } from '@testing-library/react-native';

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
  it('renders nothing without a reward', async () => {
    await render(<RewardModal />);
    expect(screen.queryByText('Workout saved')).toBeNull();
  });

  it('shows the XP earned with its breakdown and dismisses with Done', async () => {
    useRewardStore.setState({ reward: reward() });
    await render(<RewardModal />);

    expect(await screen.findByText('+126 XP')).toBeTruthy();
    expect(screen.getByText('3 sets × 10')).toBeTruthy();
    expect(screen.getByText('Workout finished')).toBeTruthy();
    expect(screen.getByText('Every planned exercise done')).toBeTruthy();
    expect(screen.getByText('2-day streak (+20%)')).toBeTruthy();
    expect(screen.getByText('+21')).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'Done' }));
    expect(useRewardStore.getState().reward).toBeNull();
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
    expect(screen.queryByText(/streak/)).toBeNull();
  });

  it('lists badges earned', async () => {
    useRewardStore.setState({ reward: reward({ unlocked: [firstWorkout] }) });
    await render(<RewardModal />);
    expect(await screen.findByText('Badge earned')).toBeTruthy();
    expect(screen.getByText(firstWorkout.name)).toBeTruthy();
  });

  it('follows the summary with a level-up step', async () => {
    useRewardStore.setState({
      reward: reward({ leveledUp: true, levelBefore: 1, levelAfter: 2, xpAfter: 140 }),
    });
    await render(<RewardModal />);

    await fireEvent.press(await screen.findByRole('button', { name: 'Continue' }));
    expect(await screen.findByText(/You went from level 1 to level 2/)).toBeTruthy();
    expect(screen.getByText('Level up')).toBeTruthy();
    expect(useRewardStore.getState().reward).not.toBeNull();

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

  it('shows level, character stats, quests and badges', async () => {
    useAuthStore.setState({ profile: profile() });
    await render(<ProgressScreen />);

    expect(await screen.findByRole('header', { name: 'Level 2' })).toBeTruthy();
    expect(screen.getByText('150 XP in total')).toBeTruthy();
    expect(screen.getByLabelText('Strength: 20')).toBeTruthy();
    expect(screen.getByLabelText(/^Endurance: /)).toBeTruthy();
    expect(screen.getByLabelText(/^Consistency: /)).toBeTruthy();

    expect(screen.getByText('Log a workout today')).toBeTruthy();
    expect(screen.getByText('Train every muscle group')).toBeTruthy();

    // Badges already earned leave this list; the rest are still to earn.
    const toEarn = ACHIEVEMENTS.length - 2;
    expect(screen.getByText(`Badges to earn · ${toEarn}`)).toBeTruthy();
    expect(screen.queryByLabelText(/^First Steps\./)).toBeNull();
    expect(screen.queryByLabelText(/^Getting Serious\./)).toBeNull();
    expect(screen.getByLabelText(/^Hundred Sets\. .* 90 of 100$/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /page of badges/ })).toBeNull();
  });

  it('loads the badges to earn as the list is scrolled, six at first', async () => {
    useAuthStore.setState({ profile: profile() });
    await render(<ProgressScreen />);
    await screen.findByRole('header', { name: 'Level 2' });

    const box = screen.getByLabelText(`Badges to earn, ${ACHIEVEMENTS.length - 2} in total`);
    // Centurion is the third to earn, Early Bird the last.
    expect(screen.getByLabelText(/^Centurion\./)).toBeTruthy();
    expect(screen.queryByLabelText(/^Early Bird\./)).toBeNull();

    const scrollTo = (y: number) => ({
      nativeEvent: {
        contentOffset: { x: 0, y },
        contentSize: { width: 390, height: 2000 },
        layoutMeasurement: { width: 390, height: 380 },
      },
    });
    // Near the end of the box each time: the next six load, then the rest.
    await fireEvent.scroll(box, scrollTo(1600));
    expect(screen.queryByLabelText(/^Early Bird\./)).toBeNull();
    await fireEvent.scroll(box, scrollTo(1600));
    await fireEvent.scroll(box, scrollTo(1600));
    expect(screen.getByLabelText(/^Early Bird\. .* Not earned yet$/)).toBeTruthy();
  });

  it('puts earned badges in the Achievements tab, newest first', async () => {
    useAuthStore.setState({ profile: profile() });
    await render(<ProgressScreen />);
    await fireEvent.press(await screen.findByRole('radio', { name: 'Achievements' }));

    expect(screen.getByText(`Achievements · 2/${ACHIEVEMENTS.length}`)).toBeTruthy();
    const earned = screen.getAllByLabelText(/\. Earned [A-Z][a-z]{2} \d/);
    expect(earned).toHaveLength(2);
    expect(earned[0].props.accessibilityLabel).toMatch(/^Getting Serious\./);
    expect(earned[1].props.accessibilityLabel).toMatch(/^First Steps\./);
    // Nothing unearned, and none of the level or quest content.
    expect(screen.queryByLabelText(/^Hundred Sets\./)).toBeNull();
    expect(screen.queryByText('Quests')).toBeNull();

    await fireEvent.press(screen.getByRole('radio', { name: 'Progress' }));
    expect(screen.getByText('Quests')).toBeTruthy();
  });

  it('says so when every badge is earned', async () => {
    useAuthStore.setState({
      profile: profile({
        achievements: Object.fromEntries(ACHIEVEMENTS.map((a) => [a.id, '2026-12-01'])),
      }),
    });
    await render(<ProgressScreen />);
    expect(await screen.findByText('Every badge earned')).toBeTruthy();
    expect(screen.getByText('Badges to earn · 0')).toBeTruthy();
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
    expect(screen.getByText(`Badges to earn · ${ACHIEVEMENTS.length}`)).toBeTruthy();
    expect(screen.getByLabelText('Strength: 0')).toBeTruthy();

    await fireEvent.press(screen.getByRole('radio', { name: 'Achievements' }));
    expect(screen.getByText('No achievements yet')).toBeTruthy();
  });
});
