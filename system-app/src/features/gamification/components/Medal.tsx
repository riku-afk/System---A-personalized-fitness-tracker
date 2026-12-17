import { BundledImage } from '@/components/BundledImage';
import { StyleSheet, View } from 'react-native';

import { Ring } from '@/components/ui';
import { GLYPHS, glyphFor } from '@/features/gamification/components/AchievementGlyph';
import { featurePanel, useTheme } from '@/theme';

export interface MedalProps {
  id: string;
  earned: boolean;
  /** How far along a badge still to earn is, 0 to 1. Drawn as a ring around it. */
  fraction?: number;
  size?: number;
}

/**
 * A badge as a round medal: solid lime once earned, a muted disc with a progress ring until then.
 * Decorative: the badge's name and state are always next to it as text.
 */
export function Medal({ id, earned, fraction = 0, size = 56 }: MedalProps) {
  const { colors } = useTheme();
  const glyph = GLYPHS[glyphFor(id)];
  const inner = size - (earned ? 4 : 12);

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.box, { width: size, height: size }]}
    >
      {earned ? null : (
        <Ring
          size={size}
          stroke={Math.max(3, size / 18)}
          fraction={fraction}
          trackColor={colors.surfaceAlt}
          style={StyleSheet.absoluteFill}
        />
      )}
      <View
        style={[
          styles.disc,
          {
            width: inner,
            height: inner,
            borderRadius: inner / 2,
            backgroundColor: earned ? featurePanel.background : colors.surfaceAlt,
          },
        ]}
      >
        {earned ? (
          <View
            style={[
              styles.inner,
              { width: inner - 10, height: inner - 10, borderRadius: (inner - 10) / 2 },
            ]}
          />
        ) : null}
        <BundledImage
          source={glyph}
          contentFit="contain"
          cachePolicy="memory-disk"
          tintColor={earned ? featurePanel.text : colors.textSecondary}
          style={{ width: size * 0.46, height: size * 0.46, opacity: earned ? 1 : 0.75 }}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { alignItems: 'center', justifyContent: 'center' },
  disc: { alignItems: 'center', justifyContent: 'center' },
  inner: { position: 'absolute', borderWidth: 1.5, borderColor: 'rgba(23, 33, 13, 0.22)' },
});
