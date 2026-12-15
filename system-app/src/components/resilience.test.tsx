import NetInfo from '@react-native-community/netinfo';
import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { ErrorFallback } from '@/components/ErrorFallback';
import { OfflineNotice } from '@/components/OfflineNotice';
import { LoadingCard, LoadingList } from '@/components/ui';
import { isOffline } from '@/lib/useOnline';

const mockAddListener = jest.mocked(NetInfo.addEventListener);

type Listener = Parameters<typeof NetInfo.addEventListener>[0];
const state = (isConnected: boolean | null, isInternetReachable: boolean | null) =>
  ({ isConnected, isInternetReachable }) as Parameters<Listener>[0];

describe('isOffline', () => {
  it.each([
    [true, true, false],
    [true, null, false],
    [null, null, false],
    [false, false, true],
    [true, false, true],
    [false, null, true],
  ])('connected %s, reachable %s -> offline %s', (connected, reachable, expected) => {
    expect(isOffline({ isConnected: connected, isInternetReachable: reachable } as never)).toBe(
      expected,
    );
  });
});

describe('OfflineNotice', () => {
  let listener: Listener;
  const unsubscribe = jest.fn();

  beforeEach(() => {
    unsubscribe.mockClear();
    mockAddListener.mockImplementation((cb) => {
      listener = cb;
      return unsubscribe;
    });
  });

  it('appears when the connection drops and goes when it returns', async () => {
    await render(<OfflineNotice />);
    expect(screen.queryByText(/You are offline/)).toBeNull();

    await act(async () => listener(state(false, false)));
    expect(screen.getByText('You are offline. Saving needs a connection.')).toBeTruthy();
    expect(screen.getByRole('alert')).toBeTruthy();

    await act(async () => listener(state(true, true)));
    expect(screen.queryByText(/You are offline/)).toBeNull();
  });

  it('stops listening when it unmounts', async () => {
    const { unmount } = await render(<OfflineNotice />);
    await unmount();
    expect(unsubscribe).toHaveBeenCalled();
  });
});

describe('loading placeholders', () => {
  it('announce what is loading instead of the empty blocks', async () => {
    await render(
      <>
        <LoadingCard label="Loading your plan" />
        <LoadingList label="Loading your history" />
      </>,
    );
    expect(screen.getByRole('progressbar', { name: 'Loading your plan' })).toBeTruthy();
    expect(screen.getByRole('progressbar', { name: 'Loading your history' })).toBeTruthy();
  });
});

describe('ErrorFallback', () => {
  it('says something went wrong and retries', async () => {
    const retry = jest.fn();
    await render(<ErrorFallback error={new Error('boom')} retry={retry} />);

    expect(screen.getByText('Something went wrong')).toBeTruthy();
    expect(screen.getByText(/workout in\s+progress is kept on this device/)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    expect(retry).toHaveBeenCalledTimes(1);
  });
});
