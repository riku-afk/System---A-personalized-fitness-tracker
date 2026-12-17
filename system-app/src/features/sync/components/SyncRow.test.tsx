import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { showInfo, showSuccess } from '@/lib/toast';
import { useOffline } from '@/lib/useOnline';
import { useAuthStore } from '@/store/auth';

import { useOutboxStore } from '../outbox';
import { syncPendingWorkouts } from '../syncWorkouts';
import { finishedWorkout } from '../testUtils';
import { SyncRow } from './SyncRow';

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

describe('SyncRow', () => {
  it('says everything is saved when nothing is waiting', async () => {
    await render(<SyncRow />);
    expect(screen.getByText('Sync')).toBeTruthy();
    expect(screen.getByText('All workouts saved to your account')).toBeTruthy();
    expect(screen.getByLabelText('Up to date')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Sync now' })).toBeNull();
  });

  it('says how many workouts are waiting', async () => {
    queue(2);
    await render(<SyncRow />);
    expect(screen.getByText('2 workouts waiting to sync')).toBeTruthy();
    expect(screen.queryByLabelText('Up to date')).toBeNull();
  });

  it('uses the singular for one', async () => {
    queue(1);
    await render(<SyncRow />);
    expect(screen.getByText('1 workout waiting to sync')).toBeTruthy();
  });

  it('syncs on demand and confirms when everything is saved', async () => {
    queue(1);
    mockSync.mockResolvedValue({ synced: [], remaining: 0 });
    await render(<SyncRow />);
    await fireEvent.press(screen.getByRole('button', { name: 'Sync now' }));
    await waitFor(() => expect(showSuccess).toHaveBeenCalledWith('All workouts synced'));
    expect(mockSync).toHaveBeenCalledWith('u1', { force: true });
  });

  it('reassures the user when it cannot sync yet', async () => {
    queue(1);
    mockSync.mockResolvedValue({ synced: [], remaining: 1 });
    await render(<SyncRow />);
    await fireEvent.press(screen.getByRole('button', { name: 'Sync now' }));
    await waitFor(() =>
      expect(showInfo).toHaveBeenCalledWith('Could not sync yet', expect.stringMatching(/safe/)),
    );
  });

  it('cannot sync while offline', async () => {
    queue(1);
    jest.mocked(useOffline).mockReturnValue(true);
    await render(<SyncRow />);
    expect(screen.getByRole('button', { name: 'Sync now' })).toBeDisabled();
    expect(screen.getByText(/You are offline/)).toBeTruthy();
  });
});
