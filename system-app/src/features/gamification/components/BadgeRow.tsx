import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui';
import {
  achievementProgress,
  type AchievementDef,
  type AchievementSnapshot,
} from '@/features/gamification/achievements';
import { AchievementGlyph } from '@/features/gamification/components/AchievementGlyph';
import { ProgressBar } from '@/features/gamification/components/ProgressBar';
import { spacing, useTheme } from '@/theme';

export const earnedOn = (iso: string) => {
  const date = new Date(iso);
  return Number.isNaN(date.getTime())
    ? 'Earned'
    : `Earned ${date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}`;
};

export interface BadgeRowProps {
  def: AchievementDef;
  /** The `yyyy-MM-dd` date it was earned, or undefined while it is still to earn. */
  earnedDate: string | undefined;
  snapshot: AchievementSnapshot;
  /** No divider under the last row of a list. */
  last?: boolean;
}

/** One badge: earned (with its date) or still to earn (with a progress bar). */
export function BadgeRow({ def, earnedDate, snapshot, last = false }: BadgeRowProps) {
  const { colors } = useTheme();
  const earned = earnedDate !== undefined;
  const bar = earned ? null : achievementProgress(def, snapshot);
  const status = earned ? earnedOn(earnedDate) : bar ? `${bar.value}/${bar.goal}` : 'Locked';

  return (
    <View
      accessible
      accessibilityLabel={`${def.name}. ${def.description} ${
        earned ? earnedOn(earnedDate) : bar ? `${bar.value} of ${bar.goal}` : 'Not earned yet'
      }`}
      style={[styles.row, !last && { borderBottomColor: colors.border, borderBottomWidth: 1 }]}
    >
      <AchievementGlyph id={def.id} earned={earned} />
      <View style={styles.body}>
        <View style={styles.top}>
          <Text variant="label" color={earned ? 'text' : 'textSecondary'} style={styles.name}>
            {def.name}
          </Text>
          <Text variant="caption" color={earned ? 'success' : 'textSecondary'}>
            {status}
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
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    paddingVertical: spacing.md,
  },
  body: { flex: 1, minWidth: 0, gap: spacing.xs },
  top: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md },
  name: { flexShrink: 1 },
});
