import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import Svg, { Circle } from 'react-native-svg';
import { DataCard, MetricStrip } from '@/components/ui/DataCard';
import { Pip } from '@/components/Pip';
import { Card, Screen, ScreenHeader, SegmentedControl, Text } from '@/components/ui';
import { InfiniteBox } from '@/components/ui/InfiniteBox';
import { ACHIEVEMENTS, type AchievementSnapshot } from '@/features/gamification/achievements';
import { BadgeRow } from '@/features/gamification/components/BadgeRow';
import { QuestRow } from '@/features/gamification/components/QuestRow';
import { levelProgress } from '@/features/gamification/levels';
import { dailyQuest, weeklyQuests } from '@/features/gamification/quests';
import { characterStats, EMPTY_TOTALS } from '@/features/gamification/totals';
import { useNow } from '@/lib/useNow';
import { useAuthStore } from '@/store/auth';
import { usePlanStore } from '@/store/plan';
import { useSessionsStore } from '@/store/sessions';
import { spacing, useTheme } from '@/theme';

type Section = 'progress' | 'achievements';

const SECTIONS = [
  { value: 'progress', label: 'Progress' },
  { value: 'achievements', label: 'Achievements' },
] as const;

/** Badges revealed at a time in a list, and the tallest its box gets. */
const BADGES_PER_BATCH = 6;
const BADGE_BOX_HEIGHT = 380;

/** Level, character stats and quests, with the badges still to earn; earned badges have their own tab. */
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
  const [section, setSection] = useState<Section>('progress');
  const toEarn = ACHIEVEMENTS.filter((a) => !(a.id in earned));
  const earnedBadges = ACHIEVEMENTS.filter((a) => a.id in earned).sort((a, b) =>
    earned[b.id].localeCompare(earned[a.id]),
  );

  return (
    <Screen>
      <ScreenHeader eyebrow="Training record" title="Progress" />

      <SegmentedControl label="View" options={SECTIONS} value={section} onChange={setSection} />

      {section === 'achievements' ? (
        <AchievementsTab earnedBadges={earnedBadges} earned={earned} snapshot={snapshot} />
      ) : (
        <>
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
                <Svg width={66} height={66} style={StyleSheet.absoluteFill}>
                  <Circle
                    cx={33}
                    cy={33}
                    r={30}
                    strokeWidth={6}
                    fill="none"
                    stroke={colors.border}
                  />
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
            Strength (STR) grows with the weight you lift, endurance (END) with sets and time
            trained, consistency (CON) with your streak and how often you show up.
          </Text>

          <Text variant="heading" accessibilityRole="header">
            Quests
          </Text>
          <Card>
            <Text variant="eyebrow" color="textSecondary">
              Today
            </Text>
            {daily ? (
              <QuestRow quest={daily} claim="daily" />
            ) : (
              <Text color="textSecondary">No quest today. Rest up.</Text>
            )}
          </Card>
          <Card>
            <Text variant="eyebrow" color="textSecondary">
              This week
            </Text>
            {weekly.map((quest) => (
              <QuestRow key={quest.id} quest={quest} claim="weekly" />
            ))}
          </Card>

          <Text variant="heading" accessibilityRole="header">
            Badges to earn · {toEarn.length}
          </Text>
          {toEarn.length === 0 ? (
            <Card>
              <Text variant="label">Every badge earned</Text>
              <Text color="textSecondary">
                You have earned all {ACHIEVEMENTS.length} badges. They are in the Achievements tab.
              </Text>
            </Card>
          ) : (
            <InfiniteBox
              items={toEarn}
              keyExtractor={(def) => def.id}
              batchSize={BADGES_PER_BATCH}
              maxHeight={BADGE_BOX_HEIGHT}
              accessibilityLabel={`Badges to earn, ${toEarn.length} in total`}
              renderItem={(def, { last }) => (
                <BadgeRow def={def} earnedDate={undefined} snapshot={snapshot} last={last} />
              )}
            />
          )}
        </>
      )}
    </Screen>
  );
}

/** The badges the user has earned, newest first. */
function AchievementsTab({
  earnedBadges,
  earned,
  snapshot,
}: {
  earnedBadges: typeof ACHIEVEMENTS;
  earned: Record<string, string>;
  snapshot: AchievementSnapshot;
}) {
  return (
    <>
      <Text variant="heading" accessibilityRole="header">
        Achievements · {earnedBadges.length}/{ACHIEVEMENTS.length}
      </Text>
      {earnedBadges.length === 0 ? (
        <Card>
          <Pip pose="ready" height={88} />
          <Text variant="label">No achievements yet</Text>
          <Text color="textSecondary">
            Finish a workout to earn your first badge. Earned badges show up here.
          </Text>
        </Card>
      ) : (
        <InfiniteBox
          items={earnedBadges}
          keyExtractor={(def) => def.id}
          batchSize={BADGES_PER_BATCH}
          maxHeight={BADGE_BOX_HEIGHT}
          accessibilityLabel={`Earned achievements, ${earnedBadges.length} in total`}
          renderItem={(def, { last }) => (
            <BadgeRow def={def} earnedDate={earned[def.id]} snapshot={snapshot} last={last} />
          )}
        />
      )}
    </>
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
});
