import { Stack } from 'expo-router';

import { backOptions } from '@/components/nav/BackButton';
import { SETTINGS_HREF } from '@/lib/routes';

export default function SettingsLayout() {
  return (
    <Stack screenOptions={{ animation: 'slide_from_right' }}>
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen
        name="profile"
        options={{ title: 'Edit profile', ...backOptions(SETTINGS_HREF) }}
      />
      <Stack.Screen
        name="connect"
        options={{ title: 'Connect an account', ...backOptions(SETTINGS_HREF) }}
      />
      <Stack.Screen
        name="password"
        options={{ title: 'Change password', ...backOptions(SETTINGS_HREF) }}
      />
    </Stack>
  );
}
