import { View } from 'react-native';

import { Button, Card, Screen, Text } from '@/components/ui';
import { signOutUser } from '@/features/auth/api';
import { authErrorMessage } from '@/features/auth/errors';
import { showError, showSuccess } from '@/lib/toast';
import { useAuthStore } from '@/store/auth';
import { useThemeStore, type ThemeMode } from '@/store/theme';
import { spacing } from '@/theme';

const MODES: ThemeMode[] = ['system', 'light', 'dark'];

/** Minimal until M6: theme switch and log out. */
export default function SettingsScreen() {
  const profile = useAuthStore((s) => s.profile);
  const mode = useThemeStore((s) => s.mode);
  const setMode = useThemeStore((s) => s.setMode);

  const onLogout = async () => {
    try {
      await signOutUser();
      showSuccess('Logged out');
    } catch (error) {
      showError('Could not log out', authErrorMessage(error));
    }
  };

  return (
    <Screen>
      <Text variant="title" accessibilityRole="header">
        Settings
      </Text>
      <Card>
        <Text variant="heading">Account</Text>
        <Text color="textSecondary">
          {profile?.username} · {profile?.email}
        </Text>
      </Card>
      <Card>
        <Text variant="heading">Theme</Text>
        <View style={{ gap: spacing.sm }}>
          {MODES.map((m) => (
            <Button
              key={m}
              title={m === mode ? `${m} (active)` : m}
              variant={m === mode ? 'primary' : 'secondary'}
              onPress={() => setMode(m)}
            />
          ))}
        </View>
      </Card>
      <Button title="Log out" variant="danger" onPress={onLogout} />
    </Screen>
  );
}
