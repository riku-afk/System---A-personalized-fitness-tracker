import AsyncStorage from '@react-native-async-storage/async-storage';

import { LIVE_NOTIFICATION_STORAGE_KEY, useLiveNotificationStore } from './liveNotification';

beforeEach(async () => {
  await AsyncStorage.clear();
  useLiveNotificationStore.setState({ enabled: true, restSeconds: 90 });
});

describe('live notification settings', () => {
  it('is on by default', () => {
    expect(useLiveNotificationStore.getState().enabled).toBe(true);
  });

  it('remembers the switch and the rest length', async () => {
    useLiveNotificationStore.getState().setEnabled(false);
    useLiveNotificationStore.getState().setRestSeconds(120);
    await new Promise((resolve) => setTimeout(resolve, 0));
    const raw = await AsyncStorage.getItem(LIVE_NOTIFICATION_STORAGE_KEY);
    expect(raw).toContain('"enabled":false');
    expect(raw).toContain('"restSeconds":120');
  });

  it('falls back to on and the default rest when the saved value is junk', async () => {
    await AsyncStorage.setItem(
      LIVE_NOTIFICATION_STORAGE_KEY,
      JSON.stringify({ state: { enabled: 'no', restSeconds: -5 }, version: 0 }),
    );
    await useLiveNotificationStore.persist.rehydrate();
    expect(useLiveNotificationStore.getState().enabled).toBe(true);
    expect(useLiveNotificationStore.getState().restSeconds).toBeGreaterThan(0);
  });
});
