import { View } from 'react-native';

import { Text } from '@/components/ui';
import { SettingsGroup } from '@/features/settings/components/SettingsGroup';
import { spacing } from '@/theme';

/** Settings card shown to guests: says where their data lives. */
export function GuestNotice() {
  return (
    <SettingsGroup title="Guest account">
      <View style={{ gap: spacing.xs }}>
        <Text variant="label">Saved on this phone only</Text>
        <Text variant="caption" color="textSecondary">
          Your plan, workouts, progress and badges are stored here and never expire. Without an
          account they are lost if you erase them, clear the app&apos;s data or uninstall it.
        </Text>
      </View>
    </SettingsGroup>
  );
}
