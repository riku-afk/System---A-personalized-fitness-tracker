import { useRef } from 'react';
import { StyleSheet, View } from 'react-native';

import { Card, Pagination, Screen, Text, type ViewHandle } from '@/components/ui';
import { ACHIEVEMENTS, achievementProgress } from '@/features/gamification/achievements';
import { ProgressBar } from '@/features/gamification/components/ProgressBar';
import { QuestRow } from '@/features/gamification/components/QuestRow';
import { XpBar } from '@/features/gamification/components/XpBar';
import { levelProgress } from '@/features/gamification/levels';
import { dailyQuest, weeklyQuests } from '@/features/gamification/quests';
import { characterStats, EMPTY_TOTALS } from '@/features/gamification/totals';
import { StatTile } from '@/features/sessions/components/StatTile';
import { useNow } from '@/lib/useNow';
import { usePagination } from '@/lib/usePagination';
import { useAuthStore } from '@/store/auth';
import { usePlanStore } from '@/store/plan';
import { useSessionsStore } from '@/store/sessions';
import { spacing } from '@/theme';

const BADGES_PER_PAGE = 6;

const earnedOn = (iso: string) => {
  const date = new Date(iso);
  return Number.isNaN(date.getTime())
    ? 'Earned'
    : `Earned ${date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}`;
};

/** Level, character stats, quests and badges. */
export default function ProgressScreen() {
  const profile = useAuthStore((s) => s.profile);
  const plan = usePlanStore((s) => s.plan);
  const sessions = useSessionsStore((s) => s.sessions);
  const now = new Date(useNow(60_000));

  const xp = profile?.xp ?? 0;
  const progress = levelProgress(xp);
  const totals = profile?.totals ?? EMPTY_TOTALS;
  const bestStreak = profile?.streak.best ?? 0;
  const earned = profile?.achievements ?? {};
  const stats = characterStats(totals, bestStreak);
  const snapshot = { totals, bestStreak, level: progress.level };

  const daily = dailyQuest(plan, sessions, now);
  const weekly = weeklyQuests(plan, sessions, now);
  const earnedCount = ACHIEVEMENTS.filter((a) => a.id in earned).length;
  const badgePaging = usePagination(ACHIEVEMENTS, BADGES_PER_PAGE);
  const badgesRef = useRef<ViewHandle>(null);

  return (
    <Screen>
      <Text variant="display" accessibilityRole="header">
        Progress
      </Text>

      <Card>
        <XpBar progress={progress} />
        <Text variant="caption" color="textSecondary">
          {xp} XP in total
        </Text>
      </Card>

      <View style={styles.grid}>
        <StatTile label="STR" value={String(stats.str)} style={styles.stat} />
        <StatTile label="END" value={String(stats.end)} style={styles.stat} />
        <StatTile label="CON" value={String(stats.con)} style={styles.stat} />
      </View>
      <Text variant="caption" color="textSecondary">
        STR grows with the weight you lift, END with sets and time trained, CON with your streak and
        how often you show up.
      </Text>

      <Text variant="heading" accessibilityRole="header">
        Quests
      </Text>
      <Card>
        <Text variant="label" color="textSecondary">
          Today
        </Text>
        {daily ? (
          <QuestRow quest={daily} />
        ) : (
          <Text color="textSecondary">No quest today. Rest up.</Text>
        )}
      </Card>
      <Card>
        <Text variant="label" color="textSecondary">
          This week
        </Text>
        {weekly.map((quest) => (
          <QuestRow key={quest.id} quest={quest} />
        ))}
      </Card>

      <Text variant="heading" accessibilityRole="header">
        Badges · {earnedCount}/{ACHIEVEMENTS.length}
      </Text>
      <View ref={badgesRef}>
        <Card>
          {badgePaging.pageItems.map((def) => {
            const date = earned[def.id];
            const bar = date === undefined ? achievementProgress(def, snapshot) : null;
            return (
              <View
                key={def.id}
                accessible
                accessibilityLabel={`${def.name}. ${def.description} ${
                  date !== undefined
                    ? earnedOn(date)
                    : bar
                      ? `${bar.value} of ${bar.goal}`
                      : 'Not earned yet'
                }`}
                style={styles.badge}
              >
                <View style={styles.badgeTop}>
                  <Text variant="label" color={date !== undefined ? 'text' : 'textSecondary'}>
                    {def.name}
                  </Text>
                  <Text variant="caption" color={date !== undefined ? 'success' : 'textSecondary'}>
                    {date !== undefined
                      ? earnedOn(date)
                      : bar
                        ? `${bar.value}/${bar.goal}`
                        : 'Locked'}
                  </Text>
                </View>
                <Text variant="caption" color="textSecondary">
                  {def.description}
                </Text>
                {bar ? (
                  <ProgressBar
                    value={bar.value}
                    goal={bar.goal}
                    accessibilityLabel={`${def.name} progress`}
                  />
                ) : null}
              </View>
            );
          })}
        </Card>
      </View>
      <Pagination
        page={badgePaging.page}
        pageCount={badgePaging.pageCount}
        onChange={badgePaging.setPage}
        noun="badges"
        scrollTo={badgesRef}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', gap: spacing.sm },
  stat: { flex: 1 },
  badge: { gap: spacing.xs },
  badgeTop: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md },
});
