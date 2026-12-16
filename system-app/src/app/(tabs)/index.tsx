import { format } from 'date-fns';
import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { DataCard, Segments } from '@/components/ui/DataCard';
import { Pip } from '@/components/Pip';
import { Button, Card, Screen, ScreenHeader, Text } from '@/components/ui';
import { PipCard } from '@/features/pet/PipCard';
import { MyAvatar } from '@/features/avatars/components/MyAvatar';
import { QuestsCard } from '@/features/gamification/components/QuestsCard';
import { XpBar } from '@/features/gamification/components/XpBar';
import { levelProgress } from '@/features/gamification/levels';
import { dailyQuest, weeklyQuests } from '@/features/gamification/quests';
import { MuscleCoverageCard } from '@/features/home/components/MuscleCoverageCard';
import { TodayCard, TodayPanel } from '@/features/home/components/TodayCard';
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
import { PIP_HREF, PROGRESS_HREF, WORKOUTS_HREF } from '@/lib/routes';
import { useNow } from '@/lib/useNow';
import { useAuthStore } from '@/store/auth';
import { usePlanStore } from '@/store/plan';
import { useSessionsStore } from '@/store/sessions';
import { featurePanel, spacing } from '@/theme';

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
        trailing={<MyAvatar size={56} />}
      />

      <Card>
        <XpBar progress={progress} />
      </Card>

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

      <PipCard onOpen={() => router.push(PIP_HREF)} />

      <View style={styles.week}>
        <Text variant="heading" accessibilityRole="header">
          This week
        </Text>
        <DataCard style={styles.volumeCard}>
          <View
            style={styles.volumeValue}
            accessible
            accessibilityLabel={`Volume: ${formatVolume(stats.volume)}`}
          >
            <Text variant="eyebrow" color="textSecondary">
              Weekly volume
            </Text>
            <Text variant="display">{formatVolume(stats.volume)}</Text>
          </View>
          <View style={styles.plot}>
            <WeeklyVolumeChart volumeByDay={stats.volumeByDay} today={today} />
          </View>
        </DataCard>
        {stats.workouts === 0 && (
          <Text color="textSecondary">No workouts logged yet this week.</Text>
        )}
        <View style={styles.grid}>
          <StatTile
            label="Workouts"
            value={stats.planned ? `${stats.workouts} / ${stats.planned}` : String(stats.workouts)}
            style={styles.tile}
          >
            <Segments
              filled={Array.from({ length: stats.planned }, (_, i) => i < stats.workouts)}
            />
          </StatTile>
          <StatTile label="Sets" value={String(stats.sets)} style={styles.tile}>
            <Text variant="caption" color="textSecondary">
              Across {stats.workouts} {stats.workouts === 1 ? 'workout' : 'workouts'}
            </Text>
          </StatTile>
        </View>
        <View
          style={styles.duration}
          accessible
          accessibilityLabel={`Time trained: ${formatDuration(stats.seconds)}`}
        >
          <Text variant="caption" color="textSecondary">
            Time trained
          </Text>
          <Text variant="label">{formatDuration(stats.seconds)}</Text>
        </View>
        <View style={styles.grid}>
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
  volumeCard: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' },
  volumeValue: { flexGrow: 1, flexBasis: 130 },
  plot: { flexGrow: 1, flexBasis: 100 },
  duration: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
  },
  welcome: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  welcomeText: { flex: 1, gap: spacing.xs },
  week: { gap: spacing.md },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  tile: { flexBasis: '47%' },
});
