import { format } from 'date-fns';
import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Pip } from '@/components/Pip';
import { Button, Screen, ScreenHeader, Text } from '@/components/ui';
import { MyAvatar } from '@/features/avatars/components/MyAvatar';
import { QuestsCard } from '@/features/gamification/components/QuestsCard';
import { levelProgress } from '@/features/gamification/levels';
import { dailyQuest, weeklyQuests } from '@/features/gamification/quests';
import { HomeChips } from '@/features/home/components/HomeChips';
import { MuscleCoverageCard } from '@/features/home/components/MuscleCoverageCard';
import { TodayPanel, TodayCard } from '@/features/home/components/TodayCard';
import { WeekCard } from '@/features/home/components/WeekCard';
import { deriveToday } from '@/features/home/today';
import { weekDays } from '@/features/home/week';
import { hasAnyTraining } from '@/features/plan/anatomy';
import { PipCard } from '@/features/pet/PipCard';
import { usePet } from '@/features/pet/usePet';
import {
  greeting,
  sessionToday,
  setsByGroup,
  streakStats,
  weekStats,
} from '@/features/sessions/stats';
import { useStartWorkout } from '@/features/sessions/useStartWorkout';
import { dayKeyFromDate } from '@/lib/dates';
import { PIP_HREF, PROGRESS_HREF, SETTINGS_HREF, WORKOUTS_HREF } from '@/lib/routes';
import { useNow } from '@/lib/useNow';
import { useAuthStore } from '@/store/auth';
import { usePlanStore } from '@/store/plan';
import { useSessionsStore } from '@/store/sessions';
import { featurePanel, spacing } from '@/theme';
import { PressableScale } from '@/components/ui/PressableScale';

/** Home: what to do now (Today), then how the week is going, Pip, quests and muscle coverage. */
export default function HomeScreen() {
  const router = useRouter();
  const profile = useAuthStore((s) => s.profile);
  const plan = usePlanStore((s) => s.plan);
  const planLoaded = usePlanStore((s) => s.loaded);
  const sessions = useSessionsStore((s) => s.sessions);
  const sessionsLoaded = useSessionsStore((s) => s.loaded);
  const { active, start, resume } = useStartWorkout();
  const pet = usePet();

  // Refreshes every minute, so the greeting and "today" roll over at midnight.
  const nowMs = useNow(60_000);
  const now = new Date(nowMs);
  const today = dayKeyFromDate(now);

  const stats = weekStats(sessions, plan, now);
  const streak = streakStats(sessions, plan, now);
  const todayState = deriveToday({
    planLoaded,
    plan,
    today,
    active,
    doneToday: sessionToday(sessions, now),
  });

  const isNewUser = planLoaded && sessionsLoaded && !hasAnyTraining(plan) && sessions.length === 0;
  const progress = levelProgress(profile?.xp ?? 0);

  return (
    <Screen>
      <View style={styles.top}>
        <ScreenHeader
          eyebrow={format(now, 'EEEE · d MMMM')}
          title={`${greeting(now.getHours())
            .replace('Good ', '')
            .replace(/^./, (c) => c.toUpperCase())}, ${profile?.username ?? 'Athlete'}.`}
          trailing={
            <PressableScale
              accessibilityRole="button"
              accessibilityLabel="Profile and settings"
              onPress={() => router.push(SETTINGS_HREF)}
              hitSlop={6}
            >
              <MyAvatar size={52} />
            </PressableScale>
          }
        />
        <HomeChips
          progress={progress}
          streak={streak.current}
          coins={pet ? pet.coins : null}
          onOpenProgress={() => router.push(PROGRESS_HREF)}
          onOpenPip={() => router.push(PIP_HREF)}
        />
      </View>

      {isNewUser ? (
        <TodayPanel>
          <View style={styles.welcome}>
            <View style={styles.welcomeText}>
              <Text variant="eyebrow" style={{ color: featurePanel.textSecondary }}>
                Your first workout
              </Text>
              <Text variant="title" style={{ color: featurePanel.text }} accessibilityRole="header">
                Welcome to System
              </Text>
              <Text style={{ color: featurePanel.textSecondary }}>
                Plan your training days, then log sets to earn XP.
              </Text>
            </View>
            <Pip pose="ready" height={104} />
          </View>
          <Button
            title="Plan your week"
            variant="inverse"
            onPress={() => router.push(WORKOUTS_HREF)}
          />
        </TodayPanel>
      ) : (
        <TodayCard
          state={todayState}
          today={today}
          onStart={() => start(today, true)}
          onStartEmpty={() => start(today, false)}
          onResume={resume}
          onPlan={() => router.push({ pathname: '/workouts/[day]', params: { day: today } })}
          onViewSession={(id) =>
            router.push({ pathname: '/workouts/history/[id]', params: { id } })
          }
        />
      )}

      {isNewUser ? null : (
        <WeekCard days={weekDays(plan, sessions, now)} stats={stats} streak={streak} />
      )}

      <PipCard onOpen={() => router.push(PIP_HREF)} />

      {isNewUser ? null : (
        <>
          <QuestsCard
            daily={dailyQuest(plan, sessions, now)}
            weekly={weeklyQuests(plan, sessions, now)}
            onOpen={() => router.push(PROGRESS_HREF)}
          />
          <MuscleCoverageCard sets={setsByGroup(sessions, now)} />
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { gap: spacing.lg },
  welcome: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  welcomeText: { flex: 1, gap: spacing.xs },
});
