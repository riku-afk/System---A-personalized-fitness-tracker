import { renderHook, waitFor } from '@testing-library/react-native';

import { useOffline } from '@/lib/useOnline';
import { useAuthStore } from '@/store/auth';
import { useSessionStore } from '@/store/session';
import { useSessionsStore } from '@/store/sessions';

import { useOutboxStore } from './outbox';
import { syncPendingWorkouts } from './syncWorkouts';
import { finishedWorkout } from './testUtils';
import { useWorkoutSync } from './useWorkoutSync';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('@/lib/firebase', () => ({ auth: {}, db: {} }));
jest.mock('@/lib/toast', () => ({
  showSuccess: jest.fn(),
  showError: jest.fn(),
  showInfo: jest.fn(),
}));
jest.mock('@/lib/useOnline', () => ({ useOffline: jest.fn(() => false) }));
jest.mock('./syncWorkouts', () => ({
  syncPendingWorkouts: jest.fn(async () => ({ synced: [], remaining: 0 })),
}));

const mockSync = jest.mocked(syncPendingWorkouts);
const mockOffline = jest.mocked(useOffline);

function queue(uid = 'u1') {
  const session = finishedWorkout(uid, 1_000);
  useOutboxStore.getState().enqueue({ id: session.id, uid, session, finishedAt: 5_000 });
  return session;
}

beforeEach(() => {
  jest.clearAllMocks();
  mockOffline.mockReturnValue(false);
  useOutboxStore.setState({ jobs: [] });
  useSessionStore.setState({ session: null });
  useSessionsStore.getState().reset();
  useAuthStore.setState({ user: { uid: 'u1' } as never, profile: { xp: 0 } as never });
});

describe('useWorkoutSync', () => {
  it('shows queued workouts in history even offline', async () => {
    mockOffline.mockReturnValue(true);
    const s = queue();
    await renderHook(() => useWorkoutSync('u1'));
    await waitFor(() => expect(useSessionsStore.getState().pending[s.id]).toBeDefined());
    expect(mockSync).not.toHaveBeenCalled();
  });

  it('syncs at launch when online and the profile has loaded', async () => {
    queue();
    await renderHook(() => useWorkoutSync('u1'));
    await waitFor(() => expect(mockSync).toHaveBeenCalledWith('u1', { force: true }));
  });

  it('waits for the profile', async () => {
    queue();
    useAuthStore.setState({ profile: null });
    await renderHook(() => useWorkoutSync('u1'));
    expect(mockSync).not.toHaveBeenCalled();
  });

  it('does nothing when no workout is waiting beyond the launch pass', async () => {
    await renderHook(() => useWorkoutSync('u1'));
    await waitFor(() => expect(mockSync).toHaveBeenCalledTimes(1));
    expect(mockSync).toHaveBeenCalledWith('u1', { force: true });
  });

  it('syncs when the connection comes back', async () => {
    mockOffline.mockReturnValue(true);
    queue();
    const { rerender } = await renderHook(() => useWorkoutSync('u1'));
    expect(mockSync).not.toHaveBeenCalled();
    mockOffline.mockReturnValue(false);
    await rerender({});
    await waitFor(() => expect(mockSync).toHaveBeenCalledWith('u1', { force: true }));
  });

  it('does not touch another account’s queue', async () => {
    queue('someone-else');
    await renderHook(() => useWorkoutSync('u1'));
    expect(useSessionsStore.getState().pending).toEqual({});
  });

  it('closes an in-progress workout that was already queued when the app was killed', async () => {
    const s = queue();
    useSessionStore.setState({ session: s });
    await renderHook(() => useWorkoutSync('u1'));
    await waitFor(() => expect(useSessionStore.getState().session).toBeNull());
  });

  it('leaves a different in-progress workout alone', async () => {
    queue();
    const other = finishedWorkout('u1', 9_000);
    useSessionStore.setState({ session: other });
    await renderHook(() => useWorkoutSync('u1'));
    await waitFor(() => expect(mockSync).toHaveBeenCalled());
    expect(useSessionStore.getState().session?.id).toBe(other.id);
  });
});
