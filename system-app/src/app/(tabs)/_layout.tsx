import { Tabs } from 'expo-router';

import { ErrorFallback } from '@/components/ErrorFallback';
import { RewardModal } from '@/features/gamification/components/RewardModal';
import { usePlanSubscription } from '@/features/plan/usePlanSubscription';
import { useSessionsSubscription } from '@/features/sessions/useSessionsSubscription';
import { useReminderSync } from '@/features/settings/useReminderSync';
import { useThemeSync } from '@/features/settings/useThemeSync';
import { useAuthStore } from '@/store/auth';
import { usePlanStore } from '@/store/plan';

import { useTheme } from '@/theme';

/** A crash inside a tab shows the fallback with the tab bar still working. */
export { ErrorFallback as ErrorBoundary };

/** Home, Workouts, Splits, Progress and Settings. Also keeps the theme and reminders in step with the profile. */
export default function TabsLayout() {
  const { colors } = useTheme();
  const uid = useAuthStore((s) => s.user?.uid);
  usePlanSubscription(uid);
  useSessionsSubscription(uid);

  const settings = useAuthStore((s) => s.profile?.settings);
  const plan = usePlanStore((s) => s.plan);
  const planLoaded = usePlanStore((s) => s.loaded);
  useThemeSync(settings?.theme);
  useReminderSync({
    enabled: settings?.notifications,
    time: settings?.reminderTime,
    plan,
    planLoaded,
  });

  return (
    <>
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
        <Tabs.Screen name="progress" options={{ title: 'Progress' }} />
        <Tabs.Screen name="settings" options={{ title: 'Settings' }} />
      </Tabs>
      <RewardModal />
    </>
  );
}
