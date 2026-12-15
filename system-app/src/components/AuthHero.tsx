import { StyleSheet, View } from 'react-native';

import { Pip, type PipPose } from '@/components/Pip';
import { useKeyboardVisible } from '@/lib/useKeyboardVisible';
import { featurePanel, radius, spacing } from '@/theme';

/**
 * Pip on a shallow lime panel above the form. Collapses while the keyboard is
 * open so the fields keep the room. `compact` is the slim header used on the
 * form-heavy routes (Register, Profile setup).
 */
export function AuthHero({
  pose = 'ready',
  compact = false,
}: {
  pose?: PipPose;
  compact?: boolean;
}) {
  const keyboardVisible = useKeyboardVisible();
  if (keyboardVisible) return null;
  return (
    <View style={[styles.panel, compact && styles.compact]}>
      <Pip pose={compact ? 'portrait' : pose} height={compact ? 64 : 150} />
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    backgroundColor: featurePanel.background,
    borderRadius: radius.feature,
    paddingVertical: spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  compact: { paddingVertical: spacing.md },
});
