import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { showInfo, showSuccess } from '@/lib/toast';
import { useOffline } from '@/lib/useOnline';
import { useAuthStore } from '@/store/auth';

import { useOutboxStore } from '../outbox';
import { syncPendingWorkouts } from '../syncWorkouts';
import { finishedWorkout } from '../testUtils';
import { SyncGroup } from './SyncGroup';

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
jest.mock('../syncWorkouts', () => ({ syncPendingWorkouts: jest.fn() }));

const mockSync = jest.mocked(syncPendingWorkouts);

function queue(n: number) {
  for (let i = 0; i < n; i++) {
    const session = finishedWorkout('u1', 1_000 + i);
    useOutboxStore
      .getState()
      .enqueue({ id: session.id, uid: 'u1', session, finishedAt: 5_000 + i });
  }
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(useOffline).mockReturnValue(false);
  useOutboxStore.setState({ jobs: [] });
  useAuthStore.setState({ user: { uid: 'u1' } as never });
});

describe('SyncGroup', () => {
  it('shows nothing when everything is synced', async () => {
    await render(<SyncGroup />);
    expect(screen.queryByText('Sync')).toBeNull();
  });

  it('says how many workouts are waiting', async () => {
    queue(2);
    await render(<SyncGroup />);
    expect(screen.getByText('2 workouts waiting to sync')).toBeTruthy();
    expect(screen.getByRole('header', { name: 'Sync' })).toBeTruthy();
  });

  it('uses the singular for one', async () => {
    queue(1);
    await render(<SyncGroup />);
    expect(screen.getByText('1 workout waiting to sync')).toBeTruthy();
  });

  it('syncs on demand and confirms when everything is saved', async () => {
    queue(1);
    mockSync.mockResolvedValue({ synced: [], remaining: 0 });
    await render(<SyncGroup />);
    await fireEvent.press(screen.getByRole('button', { name: 'Sync now' }));
    await waitFor(() => expect(showSuccess).toHaveBeenCalledWith('All workouts synced'));
    expect(mockSync).toHaveBeenCalledWith('u1', { force: true });
  });

  it('reassures the user when it cannot sync yet', async () => {
    queue(1);
    mockSync.mockResolvedValue({ synced: [], remaining: 1 });
    await render(<SyncGroup />);
    await fireEvent.press(screen.getByRole('button', { name: 'Sync now' }));
    await waitFor(() =>
      expect(showInfo).toHaveBeenCalledWith('Could not sync yet', expect.stringMatching(/safe/)),
    );
  });

  it('cannot sync while offline', async () => {
    queue(1);
    jest.mocked(useOffline).mockReturnValue(true);
    await render(<SyncGroup />);
    expect(screen.getByRole('button', { name: 'Sync now' })).toBeDisabled();
    expect(screen.getByText(/You are offline/)).toBeTruthy();
  });
});
