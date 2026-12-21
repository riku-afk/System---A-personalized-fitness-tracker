import { Stack } from 'expo-router';

import { backOptions } from '@/components/nav/BackButton';
import { HISTORY_HREF, WORKOUTS_HREF } from '@/lib/routes';

export default function WorkoutsLayout() {
  return (
    <Stack screenOptions={{ animation: 'slide_from_right' }}>
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="[day]" options={{ title: 'Edit day', ...backOptions(WORKOUTS_HREF) }} />
      {/* The screen draws its own top bar: minimise, clock and Finish. */}
      <Stack.Screen name="session" options={{ title: 'Workout', headerShown: false }} />
      <Stack.Screen
        name="history/index"
        options={{ title: 'History', ...backOptions(WORKOUTS_HREF) }}
      />
      <Stack.Screen
        name="history/[id]"
        options={{ title: 'Workout', ...backOptions(HISTORY_HREF) }}
      />
      <Stack.Screen
        name="share"
        options={{ title: 'Share workout', ...backOptions(HISTORY_HREF) }}
      />
    </Stack>
  );
}
