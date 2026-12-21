import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Toast, { type ToastConfig, type ToastConfigParams } from 'react-native-toast-message';

import { Text } from '@/components/ui/Text';
import { radius, spacing, useTheme } from '@/theme';
import { PressableScale } from '@/components/ui/PressableScale';

type Tone = 'success' | 'error' | 'info';

/** Widest a toast gets, on a tablet or a browser. */
const MAX_WIDTH = 480;

function ToastCard({ tone, text1, text2, hide }: ToastConfigParams<unknown> & { tone: Tone }) {
  const { colors, scheme } = useTheme();
  const { width } = useWindowDimensions();
  // The same gutters as the screens: 16 dp on a small phone, 20 dp from 360 dp wide.
  const gutter = width >= 360 ? spacing.screen : spacing.lg;
  const accent = { success: colors.success, error: colors.danger, info: colors.primary }[tone];
  const glyph = { success: '✓', error: '!', info: 'i' }[tone];
  const label = { success: 'Success', error: 'Error', info: 'Notice' }[tone];

  return (
    <PressableScale
      onPress={() => hide()}
      accessibilityRole={tone === 'error' ? 'alert' : 'text'}
      accessibilityLabel={[label, text1, text2].filter(Boolean).join('. ')}
      accessibilityHint="Double tap to dismiss"
      accessibilityLiveRegion={tone === 'error' ? 'assertive' : 'polite'}
      style={({ pressed }) => [
        styles.card,
        {
          width: Math.min(width - gutter * 2, MAX_WIDTH),
          // No outline: a lighter card in dark mode and the shadow in light mode lift it instead.
          backgroundColor: scheme === 'dark' ? colors.surfaceAlt : colors.surface,
        },
        pressed && styles.pressed,
      ]}
    >
      <View
        accessible={false}
        // A soft tint of the tone's color behind its symbol.
        style={[styles.badge, { backgroundColor: `${accent}29` }]}
        importantForAccessibility="no-hide-descendants"
      >
        <Text style={[styles.glyph, { color: accent }]}>{glyph}</Text>
      </View>
      <View style={styles.text}>
        {text1 ? (
          <Text variant="label" numberOfLines={2} style={styles.title}>
            {text1}
          </Text>
        ) : null}
        {text2 ? (
          <Text variant="caption" color="textSecondary" numberOfLines={4}>
            {text2}
          </Text>
        ) : null}
      </View>
    </PressableScale>
  );
}

const config: ToastConfig = {
  success: (props) => <ToastCard {...props} tone="success" />,
  error: (props) => <ToastCard {...props} tone="error" />,
  info: (props) => <ToastCard {...props} tone="info" />,
};

/** The app's toasts. Mount once, below the theme and above the screens. */
export function AppToast() {
  const insets = useSafeAreaInsets();
  return <Toast config={config} topOffset={insets.top + spacing.sm} visibilityTime={3500} />;
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 68,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    borderRadius: radius.xl,
    // Lifts it off the screen behind it.
    shadowColor: '#000',
    shadowOpacity: 0.22,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 10 },
    elevation: 10,
  },
  pressed: { opacity: 0.9 },
  badge: {
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  glyph: { fontSize: 18, lineHeight: 22, fontWeight: '800' },
  text: { flex: 1, gap: 2 },
  title: { fontSize: 15, lineHeight: 20 },
});
