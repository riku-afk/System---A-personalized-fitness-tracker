import { Card, Screen, Text } from '@/components/ui';
import { useAuthStore } from '@/store/auth';

/** Placeholder until the M4 dashboard. */
export default function HomeScreen() {
  const profile = useAuthStore((s) => s.profile);

  return (
    <Screen>
      <Text variant="display" accessibilityRole="header">
        Hello, {profile?.username}
      </Text>
      <Card>
        <Text variant="heading">Level {profile?.level}</Text>
        <Text color="textSecondary">{profile?.xp} XP</Text>
      </Card>
    </Screen>
  );
}
