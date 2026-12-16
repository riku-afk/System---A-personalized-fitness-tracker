import { PET_MOTION_STORAGE_KEY, usePetMotionStore } from './petMotion';

describe('usePetMotionStore', () => {
  beforeEach(() => usePetMotionStore.setState({ alwaysAnimate: false }));

  it('follows the phone setting until the user says otherwise', () => {
    expect(usePetMotionStore.getState().alwaysAnimate).toBe(false);
    usePetMotionStore.getState().setAlwaysAnimate(true);
    expect(usePetMotionStore.getState().alwaysAnimate).toBe(true);
  });

  it('is saved, and a damaged save falls back to following the phone', async () => {
    const AsyncStorage = jest.requireMock('@react-native-async-storage/async-storage');
    usePetMotionStore.getState().setAlwaysAnimate(true);
    expect(await AsyncStorage.getItem(PET_MOTION_STORAGE_KEY)).toContain('"alwaysAnimate":true');

    await AsyncStorage.setItem(
      PET_MOTION_STORAGE_KEY,
      JSON.stringify({ state: { alwaysAnimate: 'yes' }, version: 0 }),
    );
    await usePetMotionStore.persist.rehydrate();
    expect(usePetMotionStore.getState().alwaysAnimate).toBe(false);
  });
});
