import { Stack } from 'expo-router';

export default function WorkoutsLayout() {
  return (
    <Stack>
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="[day]" options={{ title: 'Edit day' }} />
      <Stack.Screen name="session" options={{ title: 'Workout' }} />
      <Stack.Screen name="history/index" options={{ title: 'History' }} />
      <Stack.Screen name="history/[id]" options={{ title: 'Workout' }} />
    </Stack>
  );
}
