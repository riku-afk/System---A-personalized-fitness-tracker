import { StyleSheet, View } from 'react-native';

import { Card, Glyph, Text } from '@/components/ui';
import { QuestRow } from '@/features/gamification/components/QuestRow';
import type { Quest } from '@/features/gamification/quests';
import { spacing, useTheme } from '@/theme';
import { PressableScale } from '@/components/ui/PressableScale';

/** A short list of quests separated by hairlines. */
export function QuestList({ daily, weekly }: { daily: Quest | null; weekly: readonly Quest[] }) {
  const { colors } = useTheme();
  return (
    <View>
      <Text variant="eyebrow" color="textSecondary">
        Today
      </Text>
      {daily ? (
        <QuestRow quest={daily} claim="daily" />
      ) : (
        <Text color="textSecondary" style={styles.empty}>
          No quest today. Rest up.
        </Text>
      )}
      <Text variant="eyebrow" color="textSecondary" style={styles.weekLabel}>
        This week
      </Text>
      {weekly.map((quest, i) => (
        <View
          key={quest.id}
          style={
            i > 0 && { borderTopColor: colors.border, borderTopWidth: StyleSheet.hairlineWidth }
          }
        >
          <QuestRow quest={quest} claim="weekly" />
        </View>
      ))}
    </View>
  );
}

/** Home: today's quest and this week's, with coin claims. Opens Progress. */
export function QuestsCard({
  daily,
  weekly,
  onOpen,
}: {
  daily: Quest | null;
  weekly: readonly Quest[];
  onOpen: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Card>
      <View style={styles.head}>
        <Text variant="heading" accessibilityRole="header">
          Quests
        </Text>
        <PressableScale
          accessibilityRole="link"
          accessibilityLabel="See all quests and badges"
          onPress={onOpen}
          hitSlop={8}
          style={styles.link}
        >
          <Text variant="label" color="primary">
            See all
          </Text>
          <Glyph name="chevronRight" size={14} color={colors.primary} />
        </PressableScale>
      </View>
      <QuestList daily={daily} weekly={weekly} />
    </Card>
  );
}

const styles = StyleSheet.create({
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  link: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  empty: { paddingVertical: spacing.md },
  weekLabel: { marginTop: spacing.sm },
});
