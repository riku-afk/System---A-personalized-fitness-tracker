import { renderHook, waitFor } from '@testing-library/react-native';

import { fetchAllSessions } from '@/features/sessions/api';
import type { Session } from '@/features/sessions/logic';

import { sumSessions, useAllTimeTotals } from './allTime';

jest.mock('@/lib/firebase', () => ({ auth: {}, db: {} }));
jest.mock('@/features/sessions/api', () => ({
  fetchAllSessions: jest.fn(),
  HISTORY_LIMIT: 3,
}));

const mockFetch = jest.mocked(fetchAllSessions);

const session = (id: string, over: Partial<Session> = {}): Session => ({
  id,
  title: 'Push',
  dayOfWeek: 'mon',
  exercises: [],
  totalVolume: 100,
  totalSets: 2,
  xpEarned: 0,
  startedAt: 0,
  endedAt: 30 * 60 * 1000,
  ...over,
});

describe('sumSessions', () => {
  it('adds up workouts, sets, volume and time', () => {
    expect(sumSessions([session('a'), session('b', { totalSets: 5, totalVolume: 900 })])).toEqual({
      workouts: 2,
      sets: 7,
      volume: 1000,
      seconds: 3600,
    });
  });

  it('is zero for no workouts', () => {
    expect(sumSessions([])).toEqual({ workouts: 0, sets: 0, volume: 0, seconds: 0 });
  });
});

describe('useAllTimeTotals', () => {
  beforeEach(() => mockFetch.mockReset());

  it('uses the loaded workouts, with no extra read, while there are fewer than the limit', async () => {
    const view = await renderHook(() => useAllTimeTotals('u1', [session('a'), session('b')]));
    expect(view.result.current.totals.workouts).toBe(2);
    expect(view.result.current.complete).toBe(true);
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it('reads the whole history once the limit is reached, and counts it all', async () => {
    const loaded = [session('a'), session('b'), session('c')];
    mockFetch.mockResolvedValue([...loaded, session('d'), session('e', { totalSets: 10 })]);
    const view = await renderHook(() => useAllTimeTotals('u1', loaded));

    await waitFor(() => expect(view.result.current.totals.workouts).toBe(5));
    expect(view.result.current.totals.sets).toBe(18);
    expect(view.result.current.complete).toBe(true);
  });

  it('keeps the loaded totals when the read fails', async () => {
    mockFetch.mockRejectedValue(new Error('offline'));
    const loaded = [session('a'), session('b'), session('c')];
    const view = await renderHook(() => useAllTimeTotals('u1', loaded));
    await waitFor(() => expect(mockFetch).toHaveBeenCalled());
    expect(view.result.current.totals.workouts).toBe(3);
    expect(view.result.current.complete).toBe(false);
  });
});
