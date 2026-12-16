import { BundledImage } from '@/components/BundledImage';
import { StyleSheet, View } from 'react-native';

import { Pip } from '@/components/Pip';
import { useKeyboardVisible } from '@/lib/useKeyboardVisible';
import { featurePanel, radius, spacing } from '@/theme';

/** Illustrated login banner and compact portrait for the other account forms. */
export function AuthHero({ compact = false }: { compact?: boolean }) {
  const keyboardVisible = useKeyboardVisible();
  if (keyboardVisible) return null;
  if (compact)
    return (
      <View style={styles.panel}>
        <Pip pose="portrait" height={64} />
      </View>
    );
  return (
    <BundledImage
      source={require('../../assets/system/pip-first-light.webp')}
      style={styles.banner}
      contentFit="contain"
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    />
  );
}

const styles = StyleSheet.create({
  panel: {
    backgroundColor: featurePanel.background,
    borderRadius: radius.feature,
    paddingVertical: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  banner: {
    alignSelf: 'center',
    width: '100%',
    maxWidth: 536,
    aspectRatio: 2,
    borderRadius: radius.feature,
    overflow: 'hidden',
  },
});
