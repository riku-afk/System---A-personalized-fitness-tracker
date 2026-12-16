import AsyncStorage from '@react-native-async-storage/async-storage';

import { AVATAR_STORAGE_KEY, useAvatarStore } from './avatar';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

beforeEach(async () => {
  await AsyncStorage.clear();
  useAvatarStore.setState({ byUid: {}, pending: null });
});

describe('avatar store', () => {
  it('remembers a picture per account', () => {
    useAvatarStore.getState().setAvatar('a', 'laurel');
    useAvatarStore.getState().setAvatar('b', 'goggles');
    expect(useAvatarStore.getState().byUid).toEqual({ a: 'laurel', b: 'goggles' });
  });

  it('hands the sign-up pick to the new account once, and not over an earlier choice', () => {
    useAvatarStore.getState().setPending('sunrise');
    useAvatarStore.getState().claimPending('new');
    expect(useAvatarStore.getState().byUid.new).toBe('sunrise');
    expect(useAvatarStore.getState().pending).toBeNull();

    useAvatarStore.getState().setAvatar('old', 'classic');
    useAvatarStore.getState().setPending('sweatband');
    useAvatarStore.getState().claimPending('old');
    expect(useAvatarStore.getState().byUid.old).toBe('classic');
    expect(useAvatarStore.getState().pending).toBeNull();
  });

  it('forgets a deleted account', () => {
    useAvatarStore.getState().setAvatar('a', 'laurel');
    useAvatarStore.getState().remove('a');
    expect(useAvatarStore.getState().byUid).toEqual({});
  });

  it('is saved on the device and ignores pictures it does not know', async () => {
    useAvatarStore.getState().setAvatar('a', 'laurel');
    await new Promise((r) => setTimeout(r, 0));
    const saved = JSON.parse((await AsyncStorage.getItem(AVATAR_STORAGE_KEY)) ?? '{}');
    expect(saved.state.byUid).toEqual({ a: 'laurel' });

    useAvatarStore.setState({ byUid: {}, pending: null });
    // Setting the state saves it, so put the stored value back afterwards.
    await new Promise((r) => setTimeout(r, 0));
    await AsyncStorage.setItem(
      AVATAR_STORAGE_KEY,
      JSON.stringify({ state: { byUid: { a: 'laurel', b: 'gone' }, pending: 'nope' }, version: 0 }),
    );
    await useAvatarStore.persist.rehydrate();
    expect(useAvatarStore.getState().byUid).toEqual({ a: 'laurel' });
    expect(useAvatarStore.getState().pending).toBeNull();
  });
});
