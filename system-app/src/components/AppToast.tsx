import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Toast, { type ToastConfig, type ToastConfigParams } from 'react-native-toast-message';

import { Text } from '@/components/ui/Text';
import { radius, spacing, useTheme } from '@/theme';

type Tone = 'success' | 'error' | 'info';

/** Widest a toast gets, on a tablet or a browser. */
const MAX_WIDTH = 480;

function ToastCard({ tone, text1, text2, hide }: ToastConfigParams<unknown> & { tone: Tone }) {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  // The same gutters as the screens: 16 dp on a small phone, 20 dp from 360 dp wide.
  const gutter = width >= 360 ? spacing.screen : spacing.lg;
  const accent = { success: colors.success, error: colors.danger, info: colors.primary }[tone];
  const glyph = { success: '✓', error: '!', info: 'i' }[tone];
  const label = { success: 'Success', error: 'Error', info: 'Notice' }[tone];

  return (
    <Pressable
      onPress={() => hide()}
      accessibilityRole={tone === 'error' ? 'alert' : 'text'}
      accessibilityLabel={[label, text1, text2].filter(Boolean).join('. ')}
      accessibilityHint="Double tap to dismiss"
      accessibilityLiveRegion={tone === 'error' ? 'assertive' : 'polite'}
      style={({ pressed }) => [
        styles.card,
        {
          width: Math.min(width - gutter * 2, MAX_WIDTH),
          backgroundColor: colors.surface,
          borderColor: colors.border,
        },
        pressed && styles.pressed,
      ]}
    >
      <View style={[styles.bar, { backgroundColor: accent }]} />
      <View
        accessible={false}
        style={[styles.badge, { backgroundColor: accent }]}
        importantForAccessibility="no-hide-descendants"
      >
        <Text
          style={[styles.glyph, { color: tone === 'info' ? colors.onPrimary : colors.background }]}
        >
          {glyph}
        </Text>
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
    </Pressable>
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
    minHeight: 64,
    paddingVertical: spacing.md,
    paddingRight: spacing.lg,
    paddingLeft: spacing.lg + 4,
    borderRadius: radius.lg,
    borderWidth: 1,
    overflow: 'hidden',
    // Lifts it off the screen behind it.
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
  pressed: { opacity: 0.9 },
  bar: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 4 },
  badge: {
    width: 32,
    height: 32,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  glyph: { fontSize: 18, lineHeight: 22, fontWeight: '800' },
  text: { flex: 1, gap: 2 },
  title: { fontSize: 15, lineHeight: 20 },
});
