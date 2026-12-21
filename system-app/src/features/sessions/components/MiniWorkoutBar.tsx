import { useRouter, useSegments } from 'expo-router';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui';
import { formatClock, restRemainingSeconds, type ActiveSession } from '@/features/sessions/logic';
import { useNow } from '@/lib/useNow';
import { useAuthStore } from '@/store/auth';
import { selectActiveSession, useSessionStore } from '@/store/session';
import { useTabBarStore } from '@/store/tabBar';
import { featurePanel, radius, spacing, useTheme } from '@/theme';
import { PressableScale } from '@/components/ui/PressableScale';

const BAR_HEIGHT = 58;
const GAP = spacing.sm;

/**
 * A slim bar above the floating tab bar while a workout is running and its screen is
 * closed: the clock, how many sets are ticked, and a way back in.
 */
export function MiniWorkoutBar() {
  const router = useRouter();
  const segments = useSegments() as string[];
  const uid = useAuthStore((s) => s.user?.uid);
  const session = useSessionStore(selectActiveSession(uid));
  const tabBarHeight = useTabBarStore((s) => s.height);
  const setDockHeight = useTabBarStore((s) => s.setDockHeight);

  const onSessionScreen = segments.includes('session');
  const visible = session !== null && !onSessionScreen && tabBarHeight > 0;

  // Screens leave room for the bar while it shows.
  useEffect(() => {
    setDockHeight(visible ? BAR_HEIGHT + GAP : 0);
    return () => setDockHeight(0);
  }, [visible, setDockHeight]);

  if (!session || !visible) return null;
  return (
    <Bar
      session={session}
      bottom={tabBarHeight + GAP}
      onOpen={() => router.push('/workouts/session')}
    />
  );
}

function Bar({
  session,
  bottom,
  onOpen,
}: {
  session: ActiveSession;
  bottom: number;
  onOpen: () => void;
}) {
  const { colors } = useTheme();
  const now = useNow();

  const counted = session.exercises.filter((e) => !e.skipped);
  const total = counted.reduce((sum, e) => sum + e.sets.length, 0);
  const done = counted.reduce((sum, e) => sum + e.sets.filter((s) => s.done).length, 0);
  const elapsed = formatClock((now - session.startedAt) / 1000);
  const resting = session.restEndsAt !== null;
  const rest = restRemainingSeconds(session, now);

  const detail = resting && rest > 0 ? `Rest ${formatClock(rest)}` : elapsed;

  return (
    <View pointerEvents="box-none" style={[styles.wrap, { bottom }]}>
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel={`Resume ${session.title} workout`}
        accessibilityHint={`${elapsed} elapsed, ${done} of ${total} sets done`}
        onPress={onOpen}
        style={[
          styles.bar,
          { backgroundColor: colors.surfaceAlt, borderColor: colors.borderStrong },
        ]}
      >
        <View style={[styles.live, { backgroundColor: colors.primary }]} />
        <View style={styles.text}>
          <Text variant="label" numberOfLines={1}>
            {session.title}
          </Text>
          <Text variant="caption" color="textSecondary">
            {`${detail} · ${done}/${total} sets`}
          </Text>
        </View>
        <View style={[styles.go, { backgroundColor: featurePanel.action }]}>
          <Text variant="label" style={{ color: featurePanel.onAction }}>
            Resume
          </Text>
        </View>
        <View
          style={[
            styles.progress,
            { backgroundColor: colors.primary, width: `${total ? (done / total) * 100 : 0}%` },
          ]}
        />
      </PressableScale>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: spacing.md, right: spacing.md },
  bar: {
    height: BAR_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingLeft: spacing.lg,
    paddingRight: spacing.sm,
    borderRadius: radius.card,
    borderWidth: 1,
    overflow: 'hidden',
  },
  live: { width: 9, height: 9, borderRadius: 5 },
  text: { flex: 1, minWidth: 0 },
  go: {
    minHeight: 36,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  progress: { position: 'absolute', left: 0, bottom: 0, height: 3 },
});
