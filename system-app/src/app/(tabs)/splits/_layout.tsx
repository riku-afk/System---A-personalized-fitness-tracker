import { Stack } from 'expo-router';

export default function SplitsLayout() {
  return (
    <Stack>
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="[id]" options={{ title: 'Split' }} />
      <Stack.Screen name="edit" options={{ title: 'Your split' }} />
      <Stack.Screen name="edit-day" options={{ title: 'Edit day' }} />
    </Stack>
  );
}
