import { useRef } from 'react';
import { StyleSheet, View } from 'react-native';

import Svg, { Circle } from 'react-native-svg';
import { DataCard, MetricStrip } from '@/components/ui/DataCard';
import { Pip } from '@/components/Pip';
import { Card, Pagination, Screen, ScreenHeader, Text, type ViewHandle } from '@/components/ui';
import { AchievementGlyph } from '@/features/gamification/components/AchievementGlyph';
import { ACHIEVEMENTS, achievementProgress } from '@/features/gamification/achievements';
import { ProgressBar } from '@/features/gamification/components/ProgressBar';
import { QuestRow } from '@/features/gamification/components/QuestRow';
import { levelProgress } from '@/features/gamification/levels';
import { dailyQuest, weeklyQuests } from '@/features/gamification/quests';
import { characterStats, EMPTY_TOTALS } from '@/features/gamification/totals';
import { useNow } from '@/lib/useNow';
import { usePagination } from '@/lib/usePagination';
import { useAuthStore } from '@/store/auth';
import { usePlanStore } from '@/store/plan';
import { useSessionsStore } from '@/store/sessions';
import { spacing, useTheme } from '@/theme';

const BADGES_PER_PAGE = 6;

const earnedOn = (iso: string) => {
  const date = new Date(iso);
  return Number.isNaN(date.getTime())
    ? 'Earned'
    : `Earned ${date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}`;
};

/** Level, character stats, quests and badges. */
export default function ProgressScreen() {
  const { colors } = useTheme();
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
      <ScreenHeader eyebrow="Training record" title="Progress" />

      <DataCard>
        <View style={styles.hero}>
          <View
            style={styles.ring}
            accessible
            accessibilityRole="progressbar"
            accessibilityLabel={`Level ${progress.level} progress`}
            accessibilityValue={{
              min: 0,
              max: progress.xpForNext,
              now: Math.min(progress.xpForNext, progress.xpIntoLevel),
            }}
          >
            <Svg width={66} height={66} style={StyleSheet.absoluteFill} accessible={false}>
              <Circle cx={33} cy={33} r={30} strokeWidth={6} fill="none" stroke={colors.border} />
              <Circle
                cx={33}
                cy={33}
                r={30}
                strokeWidth={6}
                fill="none"
                stroke={colors.primary}
                strokeDasharray={[60 * Math.PI, 60 * Math.PI]}
                strokeDashoffset={60 * Math.PI * (1 - Math.min(1, progress.fraction))}
                transform="rotate(-90 33 33)"
              />
            </Svg>
            <Text variant="title" adjustsFontSizeToFit numberOfLines={1}>
              {progress.level}
            </Text>
          </View>
          <View style={styles.heroText}>
            <Text variant="eyebrow" color="textSecondary">
              Current level
            </Text>
            <Text variant="title" accessibilityRole="header">
              Level {progress.level}
            </Text>
            <Text color="textSecondary">
              {progress.xpIntoLevel} / {progress.xpForNext} XP
            </Text>
          </View>
          <Pip pose="celebrate" height={76} />
        </View>
      </DataCard>
      <View style={styles.levelMeta}>
        <Text variant="caption" color="textSecondary">
          {progress.xpForNext - progress.xpIntoLevel} XP to Level {progress.level + 1}
        </Text>
        <Text variant="caption" color="textSecondary">
          {xp} XP in total
        </Text>
      </View>
      <MetricStrip
        items={[
          { label: 'Strength', value: String(stats.str) },
          { label: 'Endurance', value: String(stats.end) },
          { label: 'Consistency', value: String(stats.con) },
        ]}
      />
      <Text variant="caption" color="textSecondary">
        Strength (STR) grows with the weight you lift, endurance (END) with sets and time trained,
        consistency (CON) with your streak and how often you show up.
      </Text>

      <Text variant="heading" accessibilityRole="header">
        Quests
      </Text>
      <Card>
        <Text variant="eyebrow" color="textSecondary">
          Today
        </Text>
        {daily ? (
          <QuestRow quest={daily} />
        ) : (
          <Text color="textSecondary">No quest today. Rest up.</Text>
        )}
      </Card>
      <Card>
        <Text variant="eyebrow" color="textSecondary">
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
                <AchievementGlyph id={def.id} earned={date !== undefined} />
                <View style={styles.badgeBody}>
                  <View style={styles.badgeTop}>
                    <Text variant="label" color={date !== undefined ? 'text' : 'textSecondary'}>
                      {def.name}
                    </Text>
                    <Text
                      variant="caption"
                      color={date !== undefined ? 'success' : 'textSecondary'}
                    >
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
  ring: { width: 66, height: 66, alignItems: 'center', justifyContent: 'center' },
  levelMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  hero: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.md },
  heroText: { flexGrow: 1, flexBasis: 86, gap: spacing.xs },
  badge: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  badgeBody: { flex: 1, minWidth: 0, gap: spacing.xs },
  badgeTop: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md },
});
