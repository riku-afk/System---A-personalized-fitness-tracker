import { useState } from 'react';

import { Card, Screen, ScreenHeader, SegmentedControl, Text } from '@/components/ui';
import { ACHIEVEMENTS } from '@/features/gamification/achievements';
import { BadgesPanel } from '@/features/gamification/components/BadgesPanel';
import { CharacterCard } from '@/features/gamification/components/CharacterCard';
import { LevelCard } from '@/features/gamification/components/LevelCard';
import { NextBadgesCard } from '@/features/gamification/components/NextBadgesCard';
import { QuestList } from '@/features/gamification/components/QuestsCard';
import { WeeklySetsCard } from '@/features/gamification/components/WeeklySetsCard';
import { levelProgress } from '@/features/gamification/levels';
import { dailyQuest, weeklyQuests } from '@/features/gamification/quests';
import { characterStats, EMPTY_TOTALS } from '@/features/gamification/totals';
import { weeklySets } from '@/features/sessions/stats';
import { useNow } from '@/lib/useNow';
import { useAuthStore } from '@/store/auth';
import { usePlanStore } from '@/store/plan';
import { useSessionsStore } from '@/store/sessions';

type Section = 'overview' | 'badges';

/** Level, character stats, quests and a weekly chart; every badge lives in its own tab. */
export default function ProgressScreen() {
  const profile = useAuthStore((s) => s.profile);
  const plan = usePlanStore((s) => s.plan);
  const sessions = useSessionsStore((s) => s.sessions);
  const now = new Date(useNow(60_000));
  const [section, setSection] = useState<Section>('overview');

  const progress = levelProgress(profile?.xp ?? 0);
  const totals = profile?.totals ?? EMPTY_TOTALS;
  const bestStreak = profile?.streak.best ?? 0;
  const earned = profile?.achievements ?? {};
  const snapshot = { totals, bestStreak, level: progress.level };
  const earnedCount = ACHIEVEMENTS.filter((a) => a.id in earned).length;

  const sections = [
    { value: 'overview', label: 'Overview' },
    { value: 'badges', label: `Badges ${earnedCount}/${ACHIEVEMENTS.length}` },
  ] as const;

  return (
    <Screen>
      <ScreenHeader eyebrow="Training record" title="Progress" />
      <SegmentedControl
        label="View"
        hideLabel
        options={sections}
        value={section}
        onChange={setSection}
      />

      {section === 'badges' ? (
        <BadgesPanel earned={earned} snapshot={snapshot} />
      ) : (
        <>
          <LevelCard progress={progress} />
          <CharacterCard stats={characterStats(totals, bestStreak)} />
          <Card>
            <Text variant="heading" accessibilityRole="header">
              Quests
            </Text>
            <QuestList
              daily={dailyQuest(plan, sessions, now)}
              weekly={weeklyQuests(plan, sessions, now)}
            />
          </Card>
          <WeeklySetsCard weeks={weeklySets(sessions, now)} />
          <NextBadgesCard
            earned={earned}
            snapshot={snapshot}
            onSeeAll={() => setSection('badges')}
          />
        </>
      )}
    </Screen>
  );
}
