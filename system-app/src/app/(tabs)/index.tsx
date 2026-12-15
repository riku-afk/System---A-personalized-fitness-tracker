import { format } from 'date-fns';
import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Pip } from '@/components/Pip';
import { Button, Card, Screen, ScreenHeader, Text } from '@/components/ui';
import { QuestsCard } from '@/features/gamification/components/QuestsCard';
import { XpBar } from '@/features/gamification/components/XpBar';
import { levelProgress } from '@/features/gamification/levels';
import { dailyQuest, weeklyQuests } from '@/features/gamification/quests';
import { MuscleCoverageCard } from '@/features/home/components/MuscleCoverageCard';
import { TodayCard } from '@/features/home/components/TodayCard';
import { WeeklyVolumeChart } from '@/features/home/components/WeeklyVolumeChart';
import { deriveToday } from '@/features/home/today';
import { hasAnyTraining } from '@/features/plan/anatomy';
import { StatTile } from '@/features/sessions/components/StatTile';
import { formatDuration, formatVolume } from '@/features/sessions/logic';
import {
  greeting,
  sessionToday,
  streakStats,
  trainedMuscleCounts,
  weekStats,
} from '@/features/sessions/stats';
import { useStartWorkout } from '@/features/sessions/useStartWorkout';
import { dayKeyFromDate } from '@/lib/dates';
import { PROGRESS_HREF, WORKOUTS_HREF } from '@/lib/routes';
import { useNow } from '@/lib/useNow';
import { useAuthStore } from '@/store/auth';
import { usePlanStore } from '@/store/plan';
import { useSessionsStore } from '@/store/sessions';
import { spacing } from '@/theme';

export default function HomeScreen() {
  const router = useRouter();
  const profile = useAuthStore((s) => s.profile);
  const plan = usePlanStore((s) => s.plan);
  const planLoaded = usePlanStore((s) => s.loaded);
  const sessions = useSessionsStore((s) => s.sessions);
  const sessionsLoaded = useSessionsStore((s) => s.loaded);
  const { active, start, resume } = useStartWorkout();

  // Refreshes every minute, so the greeting and "today" roll over at midnight.
  const nowMs = useNow(60_000);
  const now = new Date(nowMs);
  const today = dayKeyFromDate(now);

  const stats = weekStats(sessions, plan, now);
  const streak = streakStats(sessions, plan, now);
  const muscleCounts = trainedMuscleCounts(sessions, now);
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
      <ScreenHeader
        eyebrow={format(now, 'EEEE · d MMMM')}
        title={`${greeting(now.getHours())
          .replace('Good ', '')
          .replace(/^./, (c) => c.toUpperCase())}, ${profile?.username ?? 'Athlete'}.`}
      />

      <Card>
        <XpBar progress={progress} />
      </Card>

      {isNewUser ? (
        <Card>
          <View style={styles.welcome}>
            <View style={styles.welcomeText}>
              <Text variant="title" accessibilityRole="header">
                Welcome to System
              </Text>
              <Text color="textSecondary">Build your week, then log each workout to level up.</Text>
            </View>
            <Pip pose="ready" height={104} />
          </View>
          <View style={styles.steps}>
            <Text>1. Plan your training days in Workouts.</Text>
            <Text>2. Start a workout and tick off each set.</Text>
            <Text>3. Come back here to see your week take shape.</Text>
          </View>
          <Button title="Plan your week" onPress={() => router.push(WORKOUTS_HREF)} />
        </Card>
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

      <View style={styles.week}>
        <Text variant="heading" accessibilityRole="header">
          This week
        </Text>
        <View style={styles.grid}>
          <StatTile
            label="Workouts"
            // "0 / 0" reads oddly when nothing is planned yet, so show just the count.
            value={
              stats.planned > 0 ? `${stats.workouts} / ${stats.planned}` : String(stats.workouts)
            }
            style={styles.tile}
          />
          <StatTile label="Volume" value={formatVolume(stats.volume)} style={styles.tile} />
          <StatTile label="Sets" value={String(stats.sets)} style={styles.tile} />
          <StatTile
            label="Time trained"
            value={formatDuration(stats.seconds)}
            style={styles.tile}
          />
          <StatTile
            label="Streak"
            value={`${streak.current} ${streak.current === 1 ? 'day' : 'days'}`}
            style={styles.tile}
          />
          <StatTile
            label="Best streak"
            value={`${streak.best} ${streak.best === 1 ? 'day' : 'days'}`}
            style={styles.tile}
          />
        </View>
      </View>

      <Card>
        <Text variant="heading" accessibilityRole="header">
          Volume by day
        </Text>
        {stats.volume === 0 ? (
          <Text color="textSecondary">No workouts logged yet this week.</Text>
        ) : null}
        <WeeklyVolumeChart volumeByDay={stats.volumeByDay} today={today} />
      </Card>

      <MuscleCoverageCard sex={profile?.sex ?? 'male'} counts={muscleCounts} />

      {isNewUser ? null : (
        <QuestsCard
          daily={dailyQuest(plan, sessions, now)}
          weekly={weeklyQuests(plan, sessions, now)}
          onOpen={() => router.push(PROGRESS_HREF)}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  steps: { gap: spacing.xs },
  welcome: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  welcomeText: { flex: 1, gap: spacing.xs },
  week: { gap: spacing.md },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  tile: { flexBasis: '47%' },
});
