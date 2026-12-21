import { Tabs } from 'expo-router';
import { Easing } from 'react-native';

import { ErrorFallback } from '@/components/ErrorFallback';
import { FloatingTabBar } from '@/components/nav/FloatingTabBar';
import { useClaimPendingAvatar } from '@/features/avatars/useClaimPendingAvatar';
import { useClaimsSubscription } from '@/features/pet/useClaimsSubscription';
import { RewardModal } from '@/features/gamification/components/RewardModal';
import { usePlanSubscription } from '@/features/plan/usePlanSubscription';
import { MissingWeightsSheet } from '@/features/sessions/components/MissingWeightsSheet';
import { MiniWorkoutBar } from '@/features/sessions/components/MiniWorkoutBar';
import { LiveNotificationHost } from '@/features/sessions/liveNotification/LiveNotificationHost';
import { useSessionsSubscription } from '@/features/sessions/useSessionsSubscription';
import { useReminderSync } from '@/features/settings/useReminderSync';
import { useWorkoutSync } from '@/features/sync/useWorkoutSync';
import { useThemeSync } from '@/features/settings/useThemeSync';
import { useAuthStore } from '@/store/auth';
import { usePlanStore } from '@/store/plan';

import { useTheme } from '@/theme';
import { motion } from '@/theme/motion';

/** A crash inside a tab shows the fallback with the tab bar still working. */
export { ErrorFallback as ErrorBoundary };

/** Home, Workouts, Splits, Progress and Settings. Also keeps the theme and reminders in step with the profile. */
export default function TabsLayout() {
  const { colors } = useTheme();
  const uid = useAuthStore((s) => s.user?.uid);
  usePlanSubscription(uid);
  useSessionsSubscription(uid);
  useClaimsSubscription(uid);
  useWorkoutSync(uid);
  useClaimPendingAvatar(uid);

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
        tabBar={(props) => <FloatingTabBar {...props} />}
        screenOptions={{
          headerShown: false,
          sceneStyle: { backgroundColor: colors.background },
          // Tabs slide and fade into each other instead of cutting. Works on the web too.
          animation: 'shift',
          transitionSpec: {
            animation: 'timing',
            config: { duration: motion.screen.tabMs, easing: Easing.out(Easing.cubic) },
          },
        }}
      >
        <Tabs.Screen name="index" options={{ title: 'Home' }} />
        <Tabs.Screen name="workouts" options={{ title: 'Workouts' }} />
        <Tabs.Screen name="splits" options={{ title: 'Splits' }} />
        <Tabs.Screen name="progress" options={{ title: 'Progress' }} />
        <Tabs.Screen name="settings" options={{ title: 'Settings' }} />
        {/* Opened from the Home card, so it has no tab of its own. */}
        <Tabs.Screen name="pip" options={{ href: null }} />
      </Tabs>
      <MiniWorkoutBar />
      <LiveNotificationHost />
      <MissingWeightsSheet />
      <RewardModal />
    </>
  );
}
