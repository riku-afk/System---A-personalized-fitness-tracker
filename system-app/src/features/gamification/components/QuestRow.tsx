import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui';
import { ProgressBar } from '@/features/gamification/components/ProgressBar';
import type { Quest } from '@/features/gamification/quests';
import type { ClaimKind } from '@/features/pet/coins';
import { QuestClaim } from '@/features/pet/QuestClaim';
import { spacing } from '@/theme';

/**
 * One quest: title, what is left, and how far along it is. With `claim`, it also shows the coin
 * reward and a button to collect it.
 */
export function QuestRow({ quest, claim }: { quest: Quest; claim?: ClaimKind }) {
  return (
    <View
      accessible
      accessibilityLabel={`${quest.title}. ${quest.done ? 'Done' : `${quest.progress} of ${quest.goal}`}. ${quest.detail}`}
      style={styles.row}
    >
      <View style={styles.top}>
        <Text variant="label" style={styles.title}>
          {quest.title}
        </Text>
        <Text variant="label" color={quest.done ? 'success' : 'textSecondary'}>
          {quest.done ? 'Done' : `${quest.progress}/${quest.goal}`}
        </Text>
      </View>
      <ProgressBar
        value={quest.progress}
        goal={quest.goal}
        tone={quest.done ? 'success' : 'primary'}
        accessibilityLabel={`${quest.title} progress`}
      />
      <Text variant="caption" color="textSecondary">
        {quest.detail}
      </Text>
      {claim ? <QuestClaim quest={quest} kind={claim} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { gap: spacing.xs },
  top: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md },
  title: { flex: 1 },
});
