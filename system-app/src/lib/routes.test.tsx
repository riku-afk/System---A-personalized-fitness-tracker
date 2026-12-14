import { router, Stack, Tabs } from 'expo-router';
import { act, renderRouter, screen } from 'expo-router/testing-library';
import { Text } from 'react-native';

import { HISTORY_HREF, WORKOUTS_HREF } from './routes';

const page = (label: string) =>
  function Page() {
    return <Text>{label}</Text>;
  };

const tree = {
  '(tabs)/_layout': () => (
    <Tabs>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="workouts" />
    </Tabs>
  ),
  '(tabs)/index': page('home'),
  '(tabs)/workouts/_layout': () => <Stack />,
  '(tabs)/workouts/index': page('workouts-index'),
  '(tabs)/workouts/session': page('session'),
  '(tabs)/workouts/[day]': page('day'),
  '(tabs)/workouts/history/index': page('history-index'),
  '(tabs)/workouts/history/[id]': page('history-id'),
};

describe('workout route constants', () => {
  it('push and replace reach the index screens', async () => {
    await renderRouter(tree);

    await act(() => router.push(HISTORY_HREF));
    expect(screen.queryByText('history-index')).toBeTruthy();

    await act(() => router.replace(WORKOUTS_HREF));
    expect(screen.queryByText('workouts-index')).toBeTruthy();
  });

  it('the typed-looking /index forms do not navigate, which is why the constants exist', async () => {
    await renderRouter(tree);
    await act(() => router.push('/workouts/history/index' as never));
    expect(screen.queryByText('history-index')).toBeNull();
  });
});
