import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui';
import { nextVote, type VoteValue } from '@/features/splits/logic';
import { compactTouchTarget, radius, spacing, useTheme } from '@/theme';
import { PressableScale } from '@/components/ui/PressableScale';

export interface VoteButtonsProps {
  score: number;
  vote: VoteValue;
  /** Called with the new vote (pressing the active arrow again clears it). */
  onVote: (next: VoteValue) => void;
  disabled?: boolean;
  /** Why voting is off, read out to screen readers. */
  disabledHint?: string;
  horizontal?: boolean;
}

/** Up/down arrows around the score. One vote per user, toggleable. */
export function VoteButtons({
  score,
  vote,
  onVote,
  disabled = false,
  disabledHint,
  horizontal = false,
}: VoteButtonsProps) {
  const { colors } = useTheme();

  const arrow = (value: 1 | -1) => {
    const active = vote === value;
    return (
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel={value === 1 ? 'Upvote' : 'Downvote'}
        accessibilityHint={disabled ? disabledHint : undefined}
        accessibilityState={{ selected: active, disabled }}
        disabled={disabled}
        onPress={() => onVote(nextVote(vote, value))}
        style={[
          styles.arrow,
          {
            backgroundColor: active ? colors.primary : colors.surfaceAlt,
            opacity: disabled ? 0.5 : 1,
          },
        ]}
      >
        <Text variant="label" style={{ color: active ? colors.onPrimary : colors.text }}>
          {value === 1 ? '▲' : '▼'}
        </Text>
      </PressableScale>
    );
  };

  return (
    <View style={[styles.wrap, horizontal && styles.horizontal]}>
      {arrow(1)}
      <Text variant="label" accessibilityLabel={`Score ${score}`} style={styles.score}>
        {score}
      </Text>
      {arrow(-1)}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: spacing.xs },
  horizontal: { flexDirection: 'row', gap: spacing.sm },
  arrow: {
    minWidth: compactTouchTarget,
    minHeight: compactTouchTarget,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  score: { minWidth: 28, textAlign: 'center' },
});
