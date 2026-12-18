import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import NamePipScreen from '@/app/name-pip';
import PipScreen from '@/app/(tabs)/pip';
import type { UserProfile } from '@/features/auth/types';
import type { Reward } from '@/features/gamification/award';
import { RewardModal } from '@/features/gamification/components/RewardModal';
import type { Quest } from '@/features/gamification/quests';
import { QuestRow } from '@/features/gamification/components/QuestRow';
import { useAuthStore } from '@/store/auth';
import { useClaimsStore } from '@/store/claims';
import { useRewardStore } from '@/store/reward';

import { buyCosmetic, claimQuest, giveItem, hatchPet, updatePetMeta } from './api';
import { ITEMS } from './items';
import { playSfx } from '@/features/sound/sfx';
import { newPet } from './pet';

jest.mock('@/lib/firebase', () => ({ auth: {}, db: {} }));
jest.mock('./api', () => ({
  ...jest.requireActual('./api'),
  buyCosmetic: jest.fn(),
  setEquipped: jest.fn(),
  hatchPet: jest.fn(),
  giveItem: jest.fn(),
  updatePetMeta: jest.fn(),
  claimQuest: jest.fn(),
}));
jest.mock('expo-router', () => ({
  ...jest.requireActual('expo-router'),
  useIsFocused: () => true,
  useNavigation: () => ({ getState: () => ({ index: 1 }) }),
  useRouter: () => ({ back: jest.fn(), replace: jest.fn(), push: jest.fn() }),
}));

// Gesture Handler needs its native root view, so tests stand in for it and keep each tile's
// pan config to check when dragging is allowed.
const mockPans: { enabled?: boolean }[] = [];
jest.mock('react-native-gesture-handler', () => ({
  GestureDetector: ({ children }: { children: unknown }) => children,
  usePanGesture: (config: { enabled?: boolean }) => {
    mockPans.push(config);
    return {};
  },
}));

jest.mock('@/features/sound/sfx', () => ({
  ...jest.requireActual('@/features/sound/sfx'),
  playSfx: jest.fn(),
}));

const mockHatch = jest.mocked(hatchPet);
const mockGive = jest.mocked(giveItem);
const mockMeta = jest.mocked(updatePetMeta);
const mockClaim = jest.mocked(claimQuest);

const profile = (over: Partial<UserProfile> = {}): UserProfile => ({
  uid: 'u1',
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
  settings: { theme: 'system', notifications: false, reminderTime: '18:00', restSeconds: 90 },
  coins: 50,
  lastRewardDay: 0,
  pet: { ...newPet('Mochi', Date.now()), guideSeen: true, hints: ['spend', 'hungry', 'sad'] },
  ...over,
});
const signIn = (over: Partial<UserProfile> = {}) =>
  useAuthStore.setState({
    user: { uid: 'u1' } as never,
    profile: profile(over),
  });

beforeEach(() => {
  jest.clearAllMocks();
  useClaimsStore.getState().reset();
  useRewardStore.setState({ reward: null });
  mockMeta.mockResolvedValue(undefined);
});

describe('name your Pip', () => {
  it('hatches Pip with the chosen name', async () => {
    signIn({ pet: null, coins: 0 });
    mockHatch.mockResolvedValue(undefined);
    await render(<NamePipScreen />);

    expect(screen.getByText('You start with 50 coins for a first meal.')).toBeTruthy();
    const input = screen.getByLabelText("Pip's name");
    await fireEvent.changeText(input, 'Biscuit');
    await fireEvent.press(screen.getByRole('button', { name: 'Hatch Pip' }));

    await waitFor(() => expect(mockHatch).toHaveBeenCalledWith('u1', 'Biscuit'));
  });

  it('asks for a name that is valid', async () => {
    signIn({ pet: null });
    await render(<NamePipScreen />);
    await fireEvent.changeText(screen.getByLabelText("Pip's name"), '   ');
    await fireEvent.press(screen.getByRole('button', { name: 'Hatch Pip' }));
    expect(await screen.findByText('Give Pip a name')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText("Pip's name"), 'Pip!!');
    await fireEvent.press(screen.getByRole('button', { name: 'Hatch Pip' }));
    expect(await screen.findByText(/Letters, numbers, spaces/)).toBeTruthy();
    expect(mockHatch).not.toHaveBeenCalled();
  });
});

describe('Pip screen', () => {
  it('shows Pip, the needs, the coin balance and the shop', async () => {
    signIn();
    await render(<PipScreen />);

    expect(await screen.findByLabelText('Mochi, baby, feeling happy')).toBeTruthy();
    expect(screen.getByLabelText('Fullness 80 out of 100')).toBeTruthy();
    expect(screen.getByLabelText('Happiness 80 out of 100')).toBeTruthy();
    expect(screen.getByLabelText('50 coins. What are coins for?')).toBeTruthy();
    // In the header and again at the start of the growth line.
    expect(screen.getAllByText('Baby')).toHaveLength(2);
    expect(screen.getByText(/ · grows up at level 5$/)).toBeTruthy();
    expect(screen.getByText('Lv 1')).toBeTruthy();
    expect(screen.getByText('Food')).toBeTruthy();
    expect(screen.getByText('Play & care')).toBeTruthy();
    expect(screen.getByText('Press, hold and drag an item onto Mochi.')).toBeTruthy();
    for (const label of [
      'Pear',
      'Blueberries',
      'Oat bowl',
      'Play ball',
      'Shell brush',
      'Gym towel',
    ]) {
      expect(screen.getByText(label)).toBeTruthy();
    }
  });

  it('previews a level-locked item and buys an available accessory separately', async () => {
    signIn();
    await render(<PipScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Wardrobe' }));
    await fireEvent.press(screen.getByText('Gym goggles'));
    expect(screen.getByLabelText('Mochi, baby, feeling happy, wearing gym goggles')).toBeTruthy();
    expect(screen.getByLabelText('Buy Gym goggles')).toBeDisabled();
    await fireEvent.press(screen.getByText('Round glasses'));
    await fireEvent.press(screen.getByLabelText('Buy Round glasses'));
    // Nothing is paid until the purchase is confirmed.
    expect(buyCosmetic).not.toHaveBeenCalled();
    expect(screen.getByText('Buy Round glasses for 40 coins?')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Confirm buying Round glasses'));
    expect(buyCosmetic).toHaveBeenCalledWith('u1', 'glasses');
  });

  it('does not buy an accessory when the purchase is cancelled', async () => {
    signIn();
    await render(<PipScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Wardrobe' }));
    await fireEvent.press(screen.getByText('Round glasses'));
    await fireEvent.press(screen.getByLabelText('Buy Round glasses'));
    await fireEvent.press(screen.getByRole('button', { name: 'Cancel' }));
    expect(buyCosmetic).not.toHaveBeenCalled();
    expect(screen.queryByText('Buy Round glasses for 40 coins?')).toBeNull();
    expect(screen.getByLabelText('Buy Round glasses')).toBeTruthy();
  });
  it('opens the care guide on the first visit and remembers it was seen', async () => {
    signIn({ pet: newPet('Mochi', Date.now()) });
    await render(<PipScreen />);

    expect(await screen.findByText('Meet Mochi')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Next' }));
    expect(await screen.findByText('How Mochi feels')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Next' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Next' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Next' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Done' }));
    await waitFor(() => expect(mockMeta).toHaveBeenCalledWith('u1', { guideSeen: true }));
    expect(screen.queryByText('Growing up')).toBeNull();
  });

  it('reopens the guide from the ? button, and on the coins card from the balance', async () => {
    signIn();
    await render(<PipScreen />);

    await fireEvent.press(await screen.findByRole('button', { name: 'How to look after Pip' }));
    expect(await screen.findByText('Meet Mochi')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Skip' }));
    expect(mockMeta).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByLabelText('50 coins. What are coins for?'));
    expect(await screen.findByText('Coins')).toBeTruthy();
  });

  it('shows each hint once, and keeps track of it', async () => {
    signIn({ pet: { ...newPet('Mochi', Date.now()), guideSeen: true, fullness: 10 } });
    await render(<PipScreen />);

    expect(await screen.findByText(/Mochi is hungry\. Give it some food/)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Got it' }));
    expect(mockMeta).toHaveBeenCalledWith('u1', { hints: ['hungry'] });
  });

  it('gives an item, and shows why one cannot be used', async () => {
    signIn({
      pet: { ...newPet('Mochi', Date.now()), guideSeen: true, hints: ['spend'], fullness: 40 },
    });
    mockGive.mockResolvedValue(newPet('Mochi', Date.now()));
    await render(<PipScreen />);

    // The same action a screen reader offers as the alternative to dragging.
    const tile = await screen.findByRole('button', { name: /^Oat bowl\./ });
    expect(tile.props.accessibilityActions).toEqual([
      { name: 'give', label: 'Give Oat bowl to Mochi for 20 coins' },
    ]);
    await fireEvent(tile, 'accessibilityAction', { nativeEvent: { actionName: 'give' } });
    await waitFor(() => expect(mockGive).toHaveBeenCalledWith('u1', 'oats'));
    // Food is eaten with the feeding sound.
    await waitFor(() => expect(playSfx).toHaveBeenCalledWith('feed'));
  });

  it('disables items that cannot be used and says why', async () => {
    signIn({
      coins: 4,
      pet: { ...newPet('Mochi', Date.now()), guideSeen: true, hints: ['earn'], fullness: 95 },
    });
    await render(<PipScreen />);

    expect(await screen.findAllByText(/Pip is full/)).toHaveLength(3);
    expect(screen.getAllByText(/Need 2 more coins/)).toHaveLength(2);
    // Nothing can be given, so nothing can be dragged either.
    const tile = screen.getByRole('button', { name: /^Pear\./ });
    expect(tile.props.accessibilityActions).toEqual([]);
    expect(mockPans.slice(-ITEMS.length).every((pan) => pan.enabled === false)).toBe(true);
  });

  it('opens an item card with what it does', async () => {
    signIn();
    await render(<PipScreen />);

    await fireEvent.press(await screen.findByRole('button', { name: /^Oat bowl\./ }));
    expect(await screen.findByText(/A full meal/)).toBeTruthy();
    expect(screen.getByText('20 coins')).toBeTruthy();
    expect(
      screen.getByRole('button', { name: 'Give Oat bowl to Mochi for 20 coins' }),
    ).toBeTruthy();
  });

  it('has no rename button here; renaming lives in Settings', async () => {
    signIn();
    await render(<PipScreen />);

    await screen.findByText('Mochi');
    expect(screen.queryByRole('button', { name: /^Rename/ })).toBeNull();
  });
});

describe('quest rewards', () => {
  const quest: Quest = {
    id: 'daily-workout',
    title: "Complete today's workout",
    detail: 'Push',
    progress: 1,
    goal: 1,
    done: true,
  };
  const today = () => {
    const d = new Date();
    return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
  };

  it('shows nothing before Pip has hatched', async () => {
    signIn({ pet: null });
    await render(<QuestRow quest={quest} claim="daily" />);
    expect(screen.queryByText(/coins/)).toBeNull();
  });

  it('shows the reward, locked until the quest is done', async () => {
    signIn();
    await render(<QuestRow quest={{ ...quest, done: false, progress: 0 }} claim="daily" />);
    expect(screen.getByText('Reward: 17 coins')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Claim/ })).toBeNull();
  });

  it('collects the coins once, then says they were collected', async () => {
    signIn({ lastRewardDay: today() });
    useClaimsStore.getState().setClaimed({});
    mockClaim.mockResolvedValue(undefined);
    await render(<QuestRow quest={quest} claim="daily" />);

    await fireEvent.press(
      screen.getByRole('button', { name: "Claim 17 coins for Complete today's workout" }),
    );
    await waitFor(() =>
      expect(mockClaim).toHaveBeenCalledWith(
        'u1',
        expect.objectContaining({ id: `daily-${today()}`, kind: 'daily' }),
        17,
      ),
    );

    useClaimsStore.getState().setClaimed({ [`daily-${today()}`]: 17 });
    expect(await screen.findByText('Collected 17 coins')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Claim/ })).toBeNull();
  });

  it('explains when a daily reward is out of reach', async () => {
    signIn({ lastRewardDay: 0 });
    useClaimsStore.getState().setClaimed({});
    await render(<QuestRow quest={quest} claim="daily" />);
    expect(screen.getByText('Only the first workout of a day earns coins')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Claim/ })).toBeNull();
  });
});

describe('reward popup', () => {
  const reward = (over: Partial<Reward> = {}): Reward => ({
    breakdown: {
      sets: 3,
      setsXp: 30,
      sessionBonus: 50,
      planBonus: 0,
      hitAllPlanned: false,
      subtotal: 80,
      streakDays: 0,
      streakPercent: 0,
      streakBonus: 0,
      total: 80,
    },
    rewarded: true,
    coinsEarned: 0,
    xpBefore: 0,
    xpAfter: 80,
    levelBefore: 1,
    levelAfter: 1,
    leveledUp: false,
    unlocked: [],
    patch: null,
    ...over,
  });

  it('adds a coins line for a level-up', async () => {
    useRewardStore.setState({ reward: reward({ coinsEarned: 14 }) });
    await render(<RewardModal />);
    expect(await screen.findByLabelText('14 coins earned for Pip')).toBeTruthy();
    expect(screen.getByText('+14')).toBeTruthy();
    expect(screen.getByText('Coins for Pip')).toBeTruthy();
  });

  it('has no coins line when none were earned', async () => {
    useRewardStore.setState({ reward: reward() });
    await render(<RewardModal />);
    await screen.findByLabelText('80 experience points earned');
    expect(screen.queryByText('Coins for Pip')).toBeNull();
  });
});
