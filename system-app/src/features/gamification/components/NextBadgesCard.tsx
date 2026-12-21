import { StyleSheet, View } from 'react-native';

import { Card, Glyph, Text } from '@/components/ui';
import {
  ACHIEVEMENTS,
  achievementProgress,
  type AchievementSnapshot,
} from '@/features/gamification/achievements';
import { Medal } from '@/features/gamification/components/Medal';
import { ProgressBar } from '@/features/gamification/components/ProgressBar';
import { spacing, useTheme } from '@/theme';
import { PressableScale } from '@/components/ui/PressableScale';

/** The three unearned badges closest to done: what to aim for next. */
export function NextBadgesCard({
  earned,
  snapshot,
  onSeeAll,
}: {
  earned: Readonly<Record<string, string>>;
  snapshot: AchievementSnapshot;
  onSeeAll: () => void;
}) {
  const { colors } = useTheme();
  const next = ACHIEVEMENTS.flatMap((def) => {
    const progress = achievementProgress(def, snapshot);
    return def.id in earned || !progress ? [] : [{ def, progress }];
  })
    .sort((a, b) => b.progress.value / b.progress.goal - a.progress.value / a.progress.goal)
    .slice(0, 3);

  return (
    <Card>
      <View style={styles.head}>
        <Text variant="heading" accessibilityRole="header">
          Closest badges
        </Text>
        <PressableScale
          accessibilityRole="link"
          accessibilityLabel="See all badges"
          onPress={onSeeAll}
          hitSlop={8}
          style={styles.link}
        >
          <Text variant="label" color="primary">
            All badges
          </Text>
          <Glyph name="chevronRight" size={14} color={colors.primary} />
        </PressableScale>
      </View>
      {next.length === 0 ? (
        <Text color="textSecondary">Every badge you can work towards is earned.</Text>
      ) : (
        next.map(({ def, progress }, i) => (
          <View
            key={def.id}
            accessible
            accessibilityLabel={`${def.name}. ${def.description} ${progress.value} of ${progress.goal}`}
            style={[
              styles.row,
              i > 0 && { borderTopColor: colors.border, borderTopWidth: StyleSheet.hairlineWidth },
            ]}
          >
            <Medal id={def.id} earned={false} fraction={progress.value / progress.goal} size={52} />
            <View style={styles.body}>
              <Text variant="label">{def.name}</Text>
              <View style={styles.meta}>
                <Text variant="caption" color="textSecondary" style={styles.desc}>
                  {def.description}
                </Text>
                <Text variant="caption" color="textSecondary" style={styles.count}>
                  {progress.value.toLocaleString('en-US')}/{progress.goal.toLocaleString('en-US')}
                </Text>
              </View>
              <ProgressBar
                value={progress.value}
                goal={progress.goal}
                accessibilityLabel={`${def.name} progress`}
              />
            </View>
          </View>
        ))
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  link: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md },
  body: { flex: 1, gap: 4 },
  meta: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md },
  desc: { flex: 1 },
  count: { fontWeight: '700' },
});
