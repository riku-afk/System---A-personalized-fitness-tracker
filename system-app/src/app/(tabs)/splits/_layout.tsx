import { Stack } from 'expo-router';

import { backOptions } from '@/components/nav/BackButton';
import { SPLIT_EDIT_HREF, SPLITS_HREF } from '@/lib/routes';

export default function SplitsLayout() {
  return (
    <Stack screenOptions={{ animation: 'slide_from_right' }}>
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="[id]" options={{ title: 'Split', ...backOptions(SPLITS_HREF) }} />
      <Stack.Screen name="edit" options={{ title: 'Your split', ...backOptions(SPLITS_HREF) }} />
      <Stack.Screen
        name="edit-day"
        options={{ title: 'Edit day', ...backOptions(SPLIT_EDIT_HREF) }}
      />
    </Stack>
  );
}
