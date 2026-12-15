import { Tabs } from 'expo-router';

import { usePlanSubscription } from '@/features/plan/usePlanSubscription';
import { useSessionsSubscription } from '@/features/sessions/useSessionsSubscription';
import { useAuthStore } from '@/store/auth';

import { useTheme } from '@/theme';

/** Tabs grow with each milestone (Workouts M2, Splits M5). */
export default function TabsLayout() {
  const { colors } = useTheme();
  const uid = useAuthStore((s) => s.user?.uid);
  usePlanSubscription(uid);
  useSessionsSubscription(uid);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Home' }} />
      <Tabs.Screen name="workouts" options={{ title: 'Workouts' }} />
      <Tabs.Screen name="splits" options={{ title: 'Splits' }} />
      <Tabs.Screen name="settings" options={{ title: 'Settings' }} />
    </Tabs>
  );
}
