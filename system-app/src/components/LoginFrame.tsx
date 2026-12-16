import { BundledImage } from '@/components/BundledImage';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui';
import { useKeyboardVisible } from '@/lib/useKeyboardVisible';
import { radius, spacing, useTheme } from '@/theme';

export function LoginFrame({ children }: { children: ReactNode }) {
  const { colors } = useTheme();
  const keyboardVisible = useKeyboardVisible();

  return (
    <View
      style={[styles.frame, { backgroundColor: colors.surface, borderColor: colors.borderStrong }]}
    >
      <View
        style={[
          styles.header,
          { backgroundColor: colors.background, borderBottomColor: colors.primary },
        ]}
      >
        <View pointerEvents="none" style={[styles.ring, { borderColor: colors.surfaceAlt }]} />
        <BundledImage
          source={require('../../assets/system/mascot/login-flex.png')}
          contentFit="contain"
          accessible={false}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={keyboardVisible ? styles.smallPortrait : styles.portrait}
        />
        <Text variant="display" color="primary" style={styles.wordmark}>
          System
        </Text>
      </View>
      <View style={styles.form}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
    borderWidth: 1,
    borderRadius: radius.feature,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: 2,
    overflow: 'hidden',
  },
  ring: {
    position: 'absolute',
    right: -42,
    top: -68,
    width: 176,
    height: 176,
    borderRadius: radius.pill,
    borderWidth: 10,
  },
  portrait: { width: 96, height: 64 },
  smallPortrait: { width: 54, height: 36 },
  wordmark: { flexShrink: 1, letterSpacing: -1 },
  form: { padding: spacing.lg, gap: spacing.lg },
});
