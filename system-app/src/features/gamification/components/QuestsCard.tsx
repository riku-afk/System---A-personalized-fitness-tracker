import { Pressable, StyleSheet, View } from 'react-native';

import { Card, Text } from '@/components/ui';
import { QuestRow } from '@/features/gamification/components/QuestRow';
import type { Quest } from '@/features/gamification/quests';
import { spacing } from '@/theme';

/** Home summary: today's quest and how many weekly quests are done. Opens Progress. */
export function QuestsCard({
  daily,
  weekly,
  onOpen,
}: {
  daily: Quest | null;
  weekly: readonly Quest[];
  onOpen: () => void;
}) {
  const weeklyDone = weekly.filter((q) => q.done).length;
  return (
    <Card>
      <View style={styles.head}>
        <Text variant="heading" accessibilityRole="header">
          Quests
        </Text>
        <Pressable
          accessibilityRole="link"
          accessibilityLabel="See all quests and badges"
          onPress={onOpen}
          hitSlop={8}
        >
          <Text variant="label" color="primary">
            See all
          </Text>
        </Pressable>
      </View>
      {daily ? (
        <QuestRow quest={daily} claim="daily" />
      ) : (
        <Text color="textSecondary">No quest today. Rest up.</Text>
      )}
      <Text variant="caption" color="textSecondary">
        {weeklyDone} of {weekly.length} weekly quests done
      </Text>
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
});
