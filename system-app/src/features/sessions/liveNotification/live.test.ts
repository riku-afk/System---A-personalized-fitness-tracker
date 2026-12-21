import AsyncStorage from '@react-native-async-storage/async-storage';

import { useLiveNotificationStore } from '@/store/liveNotification';
import { useSessionStore } from '@/store/session';

import { pushSession } from './fixtures';
import { runLiveAction } from './live';

beforeEach(async () => {
  await AsyncStorage.clear();
  useSessionStore.setState({ session: null });
  useLiveNotificationStore.setState({ enabled: true, restSeconds: 45 });
});

describe('runLiveAction', () => {
  it('ticks the next set of the saved workout with the saved rest length', async () => {
    useSessionStore.getState().start(pushSession());

    await runLiveAction('complete-set', 10_000);

    const session = useSessionStore.getState().session;
    expect(session?.exercises[0].sets[0].done).toBe(true);
    expect(session?.restEndsAt).toBe(10_000 + 45_000);
  });

  it('skips the rest', async () => {
    useSessionStore.getState().start(pushSession());
    await runLiveAction('complete-set', 10_000);
    await runLiveAction('skip-rest', 11_000);
    expect(useSessionStore.getState().session?.restEndsAt).toBeNull();
  });

  it('does nothing when there is no workout', async () => {
    await runLiveAction('complete-set', 10_000);
    expect(useSessionStore.getState().session).toBeNull();
  });
});
