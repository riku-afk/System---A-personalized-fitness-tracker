import { View } from 'react-native';

import { Button, Card, Screen, Text } from '@/components/ui';
import { isFirebaseConfigured } from '@/lib/env';
import { useThemeStore, type ThemeMode } from '@/store/theme';
import { spacing } from '@/theme';

const MODES: ThemeMode[] = ['system', 'light', 'dark'];

/** Temporary M0 landing screen. Replaced by the auth gate in M1 and tabs after. */
export default function Index() {
  const mode = useThemeStore((s) => s.mode);
  const setMode = useThemeStore((s) => s.setMode);

  return (
    <Screen>
      <Text variant="display" accessibilityRole="header">
        System
      </Text>
      <Text color="textSecondary">Your personalized fitness tracker.</Text>

      <Card>
        <Text variant="heading">Setup status</Text>
        <Text color={isFirebaseConfigured ? 'success' : 'warning'}>
          {isFirebaseConfigured
            ? 'Firebase config found.'
            : 'Firebase config missing. See .env.example.'}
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
    </Screen>
  );
}
