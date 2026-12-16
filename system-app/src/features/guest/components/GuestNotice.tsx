import { useRouter } from 'expo-router';
import { View } from 'react-native';

import { Button, Text } from '@/components/ui';
import { SettingsGroup } from '@/features/settings/components/SettingsGroup';
import { SETTINGS_CONNECT_HREF } from '@/lib/routes';
import { spacing } from '@/theme';

/** Settings card shown to guests: says where their data lives and how to keep it safe. */
export function GuestNotice() {
  const router = useRouter();
  return (
    <SettingsGroup title="Guest account">
      <View style={{ gap: spacing.sm }}>
        <Text variant="label">Saved on this phone only</Text>
        <Text variant="caption" color="textSecondary">
          Your plan, workouts, progress and badges are stored here and never expire. Without an
          account they are lost if you erase them, clear the app&apos;s data or uninstall it.
          Connect Google or email to back them up and use them on any device.
        </Text>
        <Button title="Connect an account" onPress={() => router.push(SETTINGS_CONNECT_HREF)} />
      </View>
    </SettingsGroup>
  );
}

/** Settings card for a signed-in user whose guest data never made it into the account. */
export function GuestLeftoverNotice() {
  const router = useRouter();
  return (
    <SettingsGroup title="Guest data">
      <View style={{ gap: spacing.sm }}>
        <Text variant="label">Workouts from guest mode are still on this phone</Text>
        <Text variant="caption" color="textSecondary">
          Move them into this account to keep your progress in one place.
        </Text>
        <Button
          title="Import guest data"
          variant="secondary"
          onPress={() => router.push(SETTINGS_CONNECT_HREF)}
        />
      </View>
    </SettingsGroup>
  );
}
