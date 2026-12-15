import { Pressable, StyleSheet, View } from 'react-native';

import { Card, Chip, Text } from '@/components/ui';
import { VoteButtons } from '@/features/splits/components/VoteButtons';
import { formatSummary, summarizeSplit, type VoteValue } from '@/features/splits/logic';
import { MUSCLE_GROUPS } from '@/lib/muscles';
import type { SplitDays } from '@/lib/schemas';
import { spacing } from '@/theme';

export interface SplitCardProps {
  name: string;
  description: string;
  days: SplitDays;
  /** "by someone" line. Omit for built-in presets. */
  author?: string;
  tags?: readonly string[];
  /** Vote controls. Omit for presets and private splits. */
  voting?: {
    score: number;
    vote: VoteValue;
    onVote: (next: VoteValue) => void;
    disabled?: boolean;
    disabledHint?: string;
  };
  onPress: () => void;
}

const GROUP_LABEL = Object.fromEntries(MUSCLE_GROUPS.map((g) => [g.id, g.label]));

/** One row in the Presets / Community / Mine lists. */
export function SplitCard({
  name,
  description,
  days,
  author,
  tags,
  voting,
  onPress,
}: SplitCardProps) {
  const summary = summarizeSplit(days);

  return (
    <Card style={styles.card}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${name}. ${formatSummary(summary)}`}
        onPress={onPress}
        style={styles.main}
      >
        {tags && tags.length > 0 ? (
          <Text variant="eyebrow" color="textSecondary">
            {tags.join(' · ')}
          </Text>
        ) : null}
        <Text variant="heading" numberOfLines={2}>
          {name}
        </Text>
        {author ? (
          <Text variant="caption" color="textSecondary">
            by {author}
          </Text>
        ) : null}
        {description ? (
          <Text color="textSecondary" numberOfLines={2}>
            {description}
          </Text>
        ) : null}
        <Text variant="label">{formatSummary(summary)}</Text>
        <View style={styles.chips}>
          {summary.groups.map((group) => (
            <Chip key={group} label={GROUP_LABEL[group] ?? group} />
          ))}
        </View>
      </Pressable>
      {voting ? <VoteButtons {...voting} /> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  main: { flex: 1, minWidth: 0, gap: spacing.xs },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, paddingTop: spacing.xs },
});
