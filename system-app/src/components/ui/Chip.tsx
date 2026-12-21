import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/Text';
import { compactTouchTarget, radius, spacing, useTheme } from '@/theme';
import { PressableScale } from '@/components/ui/PressableScale';

export type ChipTone = 'neutral' | 'primary' | 'secondary' | 'accent';

export interface ChipProps {
  label: string;
  /** Visual state. `neutral` is unselected; the others are filled. */
  tone?: ChipTone;
  onPress?: () => void;
  /** Selected state for screen readers, for chips that act as a filter. */
  selected?: boolean;
  accessibilityLabel?: string;
  accessibilityHint?: string;
}

/**
 * Compact pill. `primary` and `secondary` use the anatomy-map muscle colors,
 * `accent` is the app's primary color. Without `onPress` it is a static tag.
 */
export function Chip({
  label,
  tone = 'neutral',
  onPress,
  selected,
  accessibilityLabel,
  accessibilityHint,
}: ChipProps) {
  const { colors } = useTheme();

  const look = {
    neutral: { bg: colors.surface, fg: colors.text, border: colors.borderStrong },
    primary: { bg: colors.musclePrimary, fg: colors.onMuscle, border: colors.musclePrimary },
    secondary: { bg: colors.muscleSecondary, fg: colors.onMuscle, border: colors.muscleSecondary },
    accent: { bg: colors.primary, fg: colors.onPrimary, border: colors.primary },
  }[tone];

  const content = (
    <Text variant="label" style={{ color: look.fg }}>
      {label}
    </Text>
  );
  const style = [
    styles.chip,
    onPress && styles.touchable,
    { backgroundColor: look.bg, borderColor: look.border },
  ];

  if (!onPress) return <View style={style}>{content}</View>;

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={accessibilityHint}
      accessibilityState={selected === undefined ? undefined : { selected }}
      onPress={onPress}
      style={style}
    >
      {content}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  touchable: { minHeight: compactTouchTarget },
});
