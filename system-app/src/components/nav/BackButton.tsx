import { type Href } from 'expo-router';
import { Pressable, StyleSheet } from 'react-native';

import { Text } from '@/components/ui/Text';
import { useGoBack } from '@/lib/useGoBack';
import { minTouchTarget, spacing, useTheme } from '@/theme';

export interface BackButtonProps {
  /** Where to go when there is nothing to go back to (the page was opened directly). */
  fallback: Href;
}

/** The back button in the header of every screen that a main screen opens. */
export function BackButton({ fallback }: BackButtonProps) {
  const { colors } = useTheme();
  const goBack = useGoBack(fallback);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Back"
      onPress={goBack}
      hitSlop={spacing.sm}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
    >
      <Text style={[styles.chevron, { color: colors.primary }]} accessible={false}>
        {'‹'}
      </Text>
      <Text variant="label" style={{ color: colors.primary }}>
        Back
      </Text>
    </Pressable>
  );
}

/** Header options that give a screen the back button. Use as `options={backOptions(fallback)}`. */
export const backOptions = (fallback: Href) => ({
  headerLeft: () => <BackButton fallback={fallback} />,
});

const styles = StyleSheet.create({
  button: {
    minHeight: minTouchTarget,
    minWidth: minTouchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingRight: spacing.sm,
  },
  pressed: { opacity: 0.6 },
  chevron: { fontSize: 30, lineHeight: 32, marginTop: -3 },
});
