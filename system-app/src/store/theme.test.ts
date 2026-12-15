import AsyncStorage from '@react-native-async-storage/async-storage';
import { Appearance } from 'react-native';

import { THEME_STORAGE_KEY, useThemeStore } from './theme';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const setColorScheme = jest.spyOn(Appearance, 'setColorScheme').mockImplementation(() => undefined);

beforeEach(async () => {
  setColorScheme.mockClear();
  await AsyncStorage.clear();
  useThemeStore.setState({ mode: 'system' });
});

describe('theme store', () => {
  it.each([
    ['dark', 'dark'],
    ['light', 'light'],
    ['system', 'unspecified'],
  ] as const)('applies %s to the OS color scheme as %s', (mode, scheme) => {
    useThemeStore.getState().setMode(mode);
    expect(useThemeStore.getState().mode).toBe(mode);
    expect(setColorScheme).toHaveBeenCalledWith(scheme);
  });

  it('keeps the choice on the device', async () => {
    useThemeStore.getState().setMode('dark');
    await new Promise((resolve) => setTimeout(resolve, 0));
    const stored = JSON.parse((await AsyncStorage.getItem(THEME_STORAGE_KEY)) ?? '{}') as {
      state?: { mode?: string };
    };
    expect(stored.state?.mode).toBe('dark');
  });

  it('applies the saved choice when the app starts', async () => {
    await AsyncStorage.setItem(
      THEME_STORAGE_KEY,
      JSON.stringify({ state: { mode: 'light' }, version: 0 }),
    );
    await useThemeStore.persist.rehydrate();
    expect(useThemeStore.getState().mode).toBe('light');
    expect(setColorScheme).toHaveBeenCalledWith('light');
  });
});
