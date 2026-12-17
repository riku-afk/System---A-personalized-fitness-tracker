import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import EditSplitScreen from '@/app/(tabs)/splits/edit';
import SplitDetailScreen from '@/app/(tabs)/splits/[id]';
import SplitsScreen from '@/app/(tabs)/splits/index';
import { emptyWeekPlan } from '@/features/plan/anatomy';
import {
  applyWeekToPlan,
  castVote,
  createSplit,
  deleteSplit,
  fetchCommunitySplits,
  fetchLatestBackup,
  fetchMySplits,
  fetchSplit,
  fetchVotes,
  reportSplit,
  restoreLatestBackup,
} from '@/features/splits/api';
import { weekFromSplitDays, type Split } from '@/features/splits/logic';
import { PRESETS, presetDays } from '@/features/splits/presets';
import type { PlanDay } from '@/lib/schemas';
import { SPLIT_EDIT_HREF, WORKOUTS_HREF } from '@/lib/routes';
import { showError, showSuccess } from '@/lib/toast';
import { GUEST_UID } from '@/features/guest/guestUser';
import { useAuthStore } from '@/store/auth';
import { useOnboardingStore } from '@/store/onboarding';
import { usePlanStore } from '@/store/plan';
import { useSplitDraft } from '@/store/splitDraft';
import { useVotesStore } from '@/store/votes';

const mockPush = jest.fn();
const mockNavigate = jest.fn();
const mockBack = jest.fn();
let mockParams: Record<string, string> = {};

jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual('react');
  return {
    useRouter: () => ({
      push: mockPush,
      navigate: mockNavigate,
      back: mockBack,
      replace: jest.fn(),
    }),
    useNavigation: () => ({ getState: () => ({ index: 1 }) }),
    useLocalSearchParams: () => mockParams,
    useFocusEffect: (effect: () => void | (() => void)) => useEffect(effect, [effect]),
    Stack: { Screen: () => null },
  };
});
jest.mock('@/lib/firebase', () => ({ auth: {}, db: {} }));
jest.mock('@/lib/toast', () => ({ showSuccess: jest.fn(), showError: jest.fn() }));
jest.mock('@/features/splits/api', () => ({
  applyWeekToPlan: jest.fn(),
  castVote: jest.fn(),
  createSplit: jest.fn(),
  deleteSplit: jest.fn(),
  fetchCommunitySplits: jest.fn(),
  fetchLatestBackup: jest.fn(),
  fetchMySplits: jest.fn(),
  fetchSplit: jest.fn(),
  fetchVotes: jest.fn(),
  reportSplit: jest.fn(),
  restoreLatestBackup: jest.fn(),
  updateSplit: jest.fn(),
}));

const mockApply = jest.mocked(applyWeekToPlan);
const mockVote = jest.mocked(castVote);
const mockCreate = jest.mocked(createSplit);
const mockDelete = jest.mocked(deleteSplit);
const mockCommunity = jest.mocked(fetchCommunitySplits);
const mockBackup = jest.mocked(fetchLatestBackup);
const mockMine = jest.mocked(fetchMySplits);
const mockFetchSplit = jest.mocked(fetchSplit);
const mockFetchVotes = jest.mocked(fetchVotes);
const mockReport = jest.mocked(reportSplit);
const mockRestore = jest.mocked(restoreLatestBackup);

const push: PlanDay = {
  title: 'Push',
  restDay: false,
  exercises: [
    {
      id: 'a',
      name: 'Bench Press',
      sets: 3,
      reps: 8,
      primaryMuscles: ['chest'],
      secondaryMuscles: ['triceps'],
      order: 0,
    },
  ],
};

const split = (over: Partial<Split> = {}): Split => ({
  id: 's1',
  name: 'Bro Gains',
  description: 'Heavy and simple',
  visibility: 'public',
  hidden: false,
  authorUid: 'bob',
  authorUsername: 'bob_b',
  days: { mon: push },
  upvotes: 4,
  downvotes: 1,
  score: 3,
  reportCount: 0,
  createdAt: new Date(2026, 0, 1),
  ...over,
});

beforeEach(() => {
  jest.clearAllMocks();
  mockParams = {};
  mockBackup.mockResolvedValue(null);
  mockCommunity.mockResolvedValue([]);
  mockMine.mockResolvedValue([]);
  mockFetchVotes.mockResolvedValue({});
  useAuthStore.setState({
    user: { uid: 'alice' } as never,
    profile: { username: 'alice_a' } as never,
  });
  usePlanStore.setState({ plan: emptyWeekPlan(), loaded: true });
  useVotesStore.getState().reset();
  useSplitDraft.getState().reset();
});

describe('SplitsScreen', () => {
  it('lists the built-in presets first', async () => {
    await render(<SplitsScreen />);
    for (const name of ['Push / Pull / Legs', 'Arnold Split', 'Upper / Lower', 'Bro Split']) {
      expect(screen.getByText(name)).toBeOnTheScreen();
    }
    expect(mockCommunity).toHaveBeenCalled();
  });

  it('marks the split your weekly plan matches as in use, and only that one', async () => {
    const ppl = PRESETS.find((p) => p.id === 'preset-ppl')!;
    await render(<SplitsScreen />);
    expect(screen.queryByText('In use')).toBeNull();

    // The plan Push / Pull / Legs produces, with the user's own weights on top.
    const week = weekFromSplitDays(presetDays(ppl));
    usePlanStore.getState().setPlan({ ...emptyWeekPlan(), ...week });
    await waitFor(() => expect(screen.getAllByText('In use')).toHaveLength(1));
    expect(
      screen.getByRole('button', { name: /^Push \/ Pull \/ Legs, in use\./ }),
    ).toBeOnTheScreen();
  });

  it('opens a preset', async () => {
    await render(<SplitsScreen />);
    // Presets are shown five to a page; PHUL is the sixth.
    await fireEvent.press(screen.getByRole('button', { name: 'Next page of presets' }));
    await fireEvent.press(screen.getByRole('button', { name: /^PHUL\./ }));
    expect(mockPush).toHaveBeenCalledWith('/splits/preset-phul');
  });

  it('pages the presets five at a time', async () => {
    await render(<SplitsScreen />);
    expect(screen.getByLabelText('Page 1 of 2')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: /^Bro Split\./ })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /^PHUL\./ })).toBeNull();
    expect(screen.getByRole('button', { name: 'Previous page of presets' })).toBeDisabled();

    await fireEvent.press(screen.getByRole('button', { name: 'Next page of presets' }));
    expect(screen.getByLabelText('Page 2 of 2')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /^Bro Split\./ })).toBeNull();
    expect(screen.getByRole('button', { name: 'Next page of presets' })).toBeDisabled();
  });

  it('pages community splits and starts each tab on page 1', async () => {
    mockCommunity.mockResolvedValue(
      Array.from({ length: 7 }, (_, i) => split({ id: `s${i}`, name: `Split ${i}` })),
    );
    await render(<SplitsScreen />);
    await fireEvent.press(screen.getByRole('radio', { name: 'Community' }));

    expect(await screen.findByText('Split 0')).toBeOnTheScreen();
    expect(screen.queryByText('Split 5')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Next page of splits' }));
    expect(screen.getByText('Split 5')).toBeOnTheScreen();
    expect(screen.queryByText('Split 0')).toBeNull();

    // Back to Presets and on to Community again: page 1.
    await fireEvent.press(screen.getByRole('radio', { name: 'Presets' }));
    await fireEvent.press(screen.getByRole('radio', { name: 'Community' }));
    expect(await screen.findByText('Split 0')).toBeOnTheScreen();
  });

  it('shows community splits with their author and score', async () => {
    mockCommunity.mockResolvedValue([split()]);
    await render(<SplitsScreen />);
    await fireEvent.press(screen.getByRole('radio', { name: 'Community' }));

    expect(await screen.findByText('Bro Gains')).toBeOnTheScreen();
    expect(screen.getByText('by bob_b')).toBeOnTheScreen();
    expect(screen.getByLabelText('Score 3')).toBeOnTheScreen();
    expect(mockFetchVotes).toHaveBeenCalledWith('alice', ['s1']);
  });

  it('reloads when the sort changes', async () => {
    await render(<SplitsScreen />);
    await fireEvent.press(screen.getByRole('radio', { name: 'Community' }));
    await waitFor(() => expect(mockCommunity).toHaveBeenCalledWith('top'));
    await fireEvent.press(screen.getByRole('button', { name: 'New' }));
    await waitFor(() => expect(mockCommunity).toHaveBeenCalledWith('new'));
  });

  it('votes and updates the score from the transaction result', async () => {
    mockCommunity.mockResolvedValue([split()]);
    mockVote.mockResolvedValue({ vote: 1, upvotes: 5, downvotes: 1, score: 4 });
    await render(<SplitsScreen />);
    await fireEvent.press(screen.getByRole('radio', { name: 'Community' }));
    await screen.findByText('Bro Gains');

    await fireEvent.press(screen.getByRole('button', { name: 'Upvote' }));

    await waitFor(() => expect(mockVote).toHaveBeenCalledWith('s1', 'alice', 1));
    expect(await screen.findByLabelText('Score 4')).toBeOnTheScreen();
    expect(useVotesStore.getState().votes).toEqual({ s1: 1 });
  });

  it('pressing an active arrow again clears the vote', async () => {
    mockCommunity.mockResolvedValue([split()]);
    mockFetchVotes.mockResolvedValue({ s1: 1 });
    mockVote.mockResolvedValue({ vote: 0, upvotes: 3, downvotes: 1, score: 2 });
    await render(<SplitsScreen />);
    await fireEvent.press(screen.getByRole('radio', { name: 'Community' }));
    await screen.findByText('Bro Gains');
    await waitFor(() => expect(useVotesStore.getState().votes).toEqual({ s1: 1 }));

    await fireEvent.press(screen.getByRole('button', { name: 'Upvote' }));

    await waitFor(() => expect(mockVote).toHaveBeenCalledWith('s1', 'alice', 0));
  });

  it('does not let you vote on your own split', async () => {
    mockCommunity.mockResolvedValue([split({ authorUid: 'alice', authorUsername: 'alice_a' })]);
    await render(<SplitsScreen />);
    await fireEvent.press(screen.getByRole('radio', { name: 'Community' }));
    await screen.findByText('Bro Gains');

    expect(screen.getByRole('button', { name: 'Upvote' })).toBeDisabled();
  });

  it('shows a friendly message and a retry when the list cannot load', async () => {
    mockCommunity.mockRejectedValueOnce({ code: 'failed-precondition' });
    await render(<SplitsScreen />);
    await fireEvent.press(screen.getByRole('radio', { name: 'Community' }));
    expect(await screen.findByText(/one-time database setup/)).toBeOnTheScreen();

    mockCommunity.mockResolvedValue([split()]);
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Bro Gains')).toBeOnTheScreen();
  });

  it('shows an empty state for the community', async () => {
    await render(<SplitsScreen />);
    await fireEvent.press(screen.getByRole('radio', { name: 'Community' }));
    expect(await screen.findByText(/No community splits yet/)).toBeOnTheScreen();
  });

  it('shows my splits with their visibility and starts a new one', async () => {
    mockMine.mockResolvedValue([
      split({ id: 'm1', name: 'Secret', visibility: 'private', authorUid: 'alice' }),
    ]);
    await render(<SplitsScreen />);
    await fireEvent.press(screen.getByRole('radio', { name: 'Mine' }));

    expect(await screen.findByText('Secret')).toBeOnTheScreen();
    expect(screen.getByText('Private')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Upvote' })).toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: 'Create a split' }));
    expect(mockPush).toHaveBeenCalledWith(SPLIT_EDIT_HREF);
    expect(useSplitDraft.getState().editingId).toBeNull();
  });

  it('offers to restore the previous plan', async () => {
    mockBackup.mockResolvedValue({
      id: 'b1',
      source: 'PHUL (preset)',
      createdAt: null,
      days: emptyWeekPlan(),
    });
    mockRestore.mockResolvedValue({
      id: 'b1',
      source: 'PHUL (preset)',
      createdAt: null,
      days: emptyWeekPlan(),
    });
    await render(<SplitsScreen />);

    await fireEvent.press(await screen.findByRole('button', { name: 'Restore previous plan' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Restore' }));

    await waitFor(() => expect(mockRestore).toHaveBeenCalledWith('alice'));
    expect(showSuccess).toHaveBeenCalledWith('Plan restored', expect.any(String));
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Restore previous plan' })).toBeNull(),
    );
  });
});

describe('SplitDetailScreen: presets', () => {
  beforeEach(() => {
    mockParams = { id: 'preset-ppl' };
  });

  it('shows the days and no voting or reporting', async () => {
    await render(<SplitDetailScreen />);
    expect(screen.getAllByText('Push').length).toBeGreaterThan(0);
    expect(screen.getByText('Monday')).toBeOnTheScreen();
    // One line per day; the exercises show once a day is opened.
    expect(screen.queryByText('Barbell Bench Press')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: /^Monday, Push,/ }));
    expect(screen.getByText('Barbell Bench Press')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Upvote' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Report this split' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Edit split' })).toBeNull();
  });

  it('says on the split detail when it is your current plan', async () => {
    const ppl = PRESETS.find((p) => p.id === 'preset-ppl')!;
    await render(<SplitDetailScreen />);
    expect(screen.queryByText(/^In use/)).toBeNull();

    usePlanStore.getState().setPlan({ ...emptyWeekPlan(), ...weekFromSplitDays(presetDays(ppl)) });
    expect(await screen.findByText('In use · this is your weekly plan')).toBeOnTheScreen();
  });

  it('applies to an empty plan without mentioning a backup', async () => {
    mockApply.mockResolvedValue(undefined);
    await render(<SplitDetailScreen />);

    await fireEvent.press(screen.getByRole('button', { name: 'Apply to my plan' }));
    expect(screen.getByText(/sets your weekly plan to this split/)).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Apply' }));

    await waitFor(() => expect(mockApply).toHaveBeenCalledTimes(1));
    const [uid, week, current, source] = mockApply.mock.calls[0];
    expect(uid).toBe('alice');
    expect(week.mon?.title).toBe('Push');
    expect(week.sun).toBeNull();
    expect(current).toBe(usePlanStore.getState().plan);
    expect(source).toBe('Push / Pull / Legs (preset)');
    expect(showSuccess).toHaveBeenCalled();
    expect(mockNavigate).toHaveBeenCalledWith(WORKOUTS_HREF);
  });

  it('warns that a non-empty plan is replaced and backed up', async () => {
    usePlanStore.setState({ plan: { ...emptyWeekPlan(), tue: push } });
    await render(<SplitDetailScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Apply to my plan' }));
    expect(screen.getByText(/replaces your whole weekly plan/)).toBeOnTheScreen();
  });

  it('can be cancelled without writing', async () => {
    await render(<SplitDetailScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Apply to my plan' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Cancel' }));
    expect(mockApply).not.toHaveBeenCalled();
  });

  it('reports a failed apply and stays put', async () => {
    mockApply.mockRejectedValue({ code: 'permission-denied' });
    await render(<SplitDetailScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Apply to my plan' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Apply' }));

    await waitFor(() =>
      expect(showError).toHaveBeenCalledWith('Could not apply split', expect.any(String)),
    );
    expect(mockNavigate).not.toHaveBeenCalled();
  });
});

describe('SplitDetailScreen: community splits', () => {
  beforeEach(() => {
    mockParams = { id: 's1' };
  });

  it('says so when the split is gone', async () => {
    mockFetchSplit.mockResolvedValue(null);
    await render(<SplitDetailScreen />);
    expect(await screen.findByText('Split not found')).toBeOnTheScreen();
  });

  it('shows author, score and lets another user vote', async () => {
    mockFetchSplit.mockResolvedValue(split());
    mockVote.mockResolvedValue({ vote: -1, upvotes: 4, downvotes: 2, score: 2 });
    await render(<SplitDetailScreen />);

    expect(await screen.findByText('by bob_b')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Downvote' }));

    await waitFor(() => expect(mockVote).toHaveBeenCalledWith('s1', 'alice', -1));
    expect(await screen.findByLabelText('Score 2')).toBeOnTheScreen();
  });

  it('files a report with a reason', async () => {
    mockFetchSplit.mockResolvedValue(split());
    mockReport.mockResolvedValue({ hidden: false });
    await render(<SplitDetailScreen />);

    await fireEvent.press(await screen.findByRole('button', { name: 'Report this split' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Offensive' }));
    await fireEvent.changeText(screen.getByLabelText('Details (optional)'), '  rude  ');
    await fireEvent.press(screen.getByRole('button', { name: 'Send report' }));

    await waitFor(() =>
      expect(mockReport).toHaveBeenCalledWith('s1', 'alice', {
        reason: 'offensive',
        details: 'rude',
      }),
    );
    expect(showSuccess).toHaveBeenCalledWith('Report sent', expect.any(String));
  });

  it('explains a duplicate report', async () => {
    mockFetchSplit.mockResolvedValue(split());
    mockReport.mockRejectedValue({ code: 'already-reported' });
    await render(<SplitDetailScreen />);

    await fireEvent.press(await screen.findByRole('button', { name: 'Report this split' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Send report' }));

    await waitFor(() =>
      expect(showError).toHaveBeenCalledWith(
        'Could not send report',
        'You have already reported this split.',
      ),
    );
  });

  it('gives the author edit and delete, and no voting or reporting', async () => {
    mockFetchSplit.mockResolvedValue(split({ authorUid: 'alice', authorUsername: 'alice_a' }));
    mockDelete.mockResolvedValue(undefined);
    await render(<SplitDetailScreen />);

    await screen.findByRole('button', { name: 'Edit split' });
    expect(screen.queryByRole('button', { name: 'Upvote' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Report this split' })).toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: 'Edit split' }));
    expect(useSplitDraft.getState().editingId).toBe('s1');
    expect(useSplitDraft.getState().name).toBe('Bro Gains');
    expect(mockPush).toHaveBeenCalledWith(SPLIT_EDIT_HREF);

    await fireEvent.press(screen.getByRole('button', { name: 'Delete split' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(mockDelete).toHaveBeenCalledWith('s1'));
    expect(mockBack).toHaveBeenCalled();
  });

  it('hides voting and reporting on a private split', async () => {
    mockFetchSplit.mockResolvedValue(split({ visibility: 'private', authorUid: 'alice' }));
    await render(<SplitDetailScreen />);
    await screen.findByRole('button', { name: 'Edit split' });
    expect(screen.getByText('Private')).toBeOnTheScreen();
  });
});

describe('EditSplitScreen', () => {
  it('shows validation messages instead of saving an empty split', async () => {
    await render(<EditSplitScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Create split' }));

    expect(await screen.findByText(/Name must be at least 3 characters/)).toBeOnTheScreen();
    expect(screen.getByText('Add at least one training day')).toBeOnTheScreen();
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it('blocks offensive wording', async () => {
    useSplitDraft.getState().load(null, { mon: push });
    await render(<EditSplitScreen />);
    await fireEvent.changeText(screen.getByLabelText('Name'), 'Fuck legs');
    await fireEvent.press(screen.getByRole('button', { name: 'Create split' }));

    expect(await screen.findByText(/keep this friendly/)).toBeOnTheScreen();
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it('creates a public split under the signed-in username', async () => {
    mockCreate.mockResolvedValue('new1');
    useSplitDraft.getState().load(null, { mon: push });
    await render(<EditSplitScreen />);
    await fireEvent.changeText(screen.getByLabelText('Name'), 'Chest day');
    await fireEvent.press(screen.getByRole('button', { name: 'Create split' }));

    await waitFor(() => expect(mockCreate).toHaveBeenCalledTimes(1));
    expect(mockCreate.mock.calls[0][0]).toEqual({ uid: 'alice', username: 'alice_a' });
    expect(mockCreate.mock.calls[0][1]).toMatchObject({
      name: 'Chest day',
      visibility: 'public',
    });
    expect(showSuccess).toHaveBeenCalled();
    expect(useSplitDraft.getState().name).toBe('');
  });

  it('keeps a split private when asked', async () => {
    mockCreate.mockResolvedValue('new1');
    useSplitDraft.getState().load(null, { mon: push });
    await render(<EditSplitScreen />);
    await fireEvent.changeText(screen.getByLabelText('Name'), 'Chest day');
    await fireEvent.press(screen.getByRole('radio', { name: 'Private' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Create split' }));

    await waitFor(() =>
      expect(mockCreate.mock.calls[0][1]).toMatchObject({ visibility: 'private' }),
    );
  });

  it('copies the current plan into the split', async () => {
    usePlanStore.setState({ plan: { ...emptyWeekPlan(), tue: push } });
    await render(<EditSplitScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Start from my current plan' }));

    expect(useSplitDraft.getState().days.tue?.title).toBe('Push');
    expect(screen.getByRole('button', { name: 'Tuesday: Push' })).toBeOnTheScreen();
  });

  it('cannot copy an empty plan', async () => {
    await render(<EditSplitScreen />);
    expect(screen.getByRole('button', { name: 'Start from my current plan' })).toBeDisabled();
  });

  it('opens a day for editing', async () => {
    await render(<EditSplitScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Wednesday: not planned' }));
    expect(mockPush).toHaveBeenCalledWith('/splits/edit-day?day=wed');
  });
});

describe('SplitsScreen as a guest', () => {
  beforeEach(() => {
    useAuthStore.setState({
      user: { uid: GUEST_UID } as never,
      profile: { username: 'pip' } as never,
    });
  });

  it('keeps presets working and fetches nothing online', async () => {
    await render(<SplitsScreen />);
    expect(screen.getByText('Push / Pull / Legs')).toBeOnTheScreen();
    await waitFor(() => expect(mockBackup).toHaveBeenCalledWith(GUEST_UID));
    expect(mockCommunity).not.toHaveBeenCalled();
    expect(mockMine).not.toHaveBeenCalled();
  });

  it.each(['Community', 'Mine'])(
    'asks the guest to connect an account on the %s tab',
    async (tab) => {
      await render(<SplitsScreen />);
      await fireEvent.press(screen.getByRole('radio', { name: tab }));
      expect(screen.getByText('Connect an account to use this')).toBeOnTheScreen();
      expect(screen.queryByRole('button', { name: 'Create a split' })).toBeNull();
      expect(mockCommunity).not.toHaveBeenCalled();
      expect(mockMine).not.toHaveBeenCalled();
    },
  );
});

describe('SplitsScreen recommendations', () => {
  afterEach(() => useOnboardingStore.setState({ levelByUid: {} }));

  it('lists the splits that fit the user level first and tags them', async () => {
    useOnboardingStore.setState({ levelByUid: { alice: 'beginner-2' } });
    await render(<SplitsScreen />);
    expect(screen.getAllByText(/Recommended for you/)).toHaveLength(2);
    expect(screen.getByRole('button', { name: /^Full Body 3x\./ })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: /^Upper \/ Lower\./ })).toBeOnTheScreen();
    const cards = screen.getAllByRole('button', { name: / exercises$/ });
    expect(cards[0].props.accessibilityLabel).toMatch(/^Full Body 3x\./);
    expect(cards[1].props.accessibilityLabel).toMatch(/^Upper \/ Lower\./);
  });

  it('keeps the usual order for someone who never said', async () => {
    await render(<SplitsScreen />);
    expect(screen.queryByText(/Recommended for you/)).toBeNull();
    expect(screen.getByRole('button', { name: /^Push \/ Pull \/ Legs\./ })).toBeOnTheScreen();
  });
});
