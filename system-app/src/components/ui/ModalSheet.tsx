import type { ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';

import { Text } from '@/components/ui/Text';
import { useModalPresence } from '@/components/ui/useModalPresence';
import { compactTouchTarget, radius, spacing, useTheme } from '@/theme';

export interface ModalSheetProps {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  /**
   * Fill most of the screen height, so a list inside can take the leftover
   * space (give it `flex: 1`). Without it the sheet is only as tall as its content.
   */
  tall?: boolean;
}

/** Widest the sheet gets on tablets and desktop browsers; phones use the full width. */
const SHEET_MAX_WIDTH = 640;

/** Bottom sheet over a dimmed backdrop. Works on native and web. */
export function ModalSheet({ visible, title, onClose, children, tall = false }: ModalSheetProps) {
  const { colors } = useTheme();
  const { height } = useWindowDimensions();
  const { present, progress } = useModalPresence(visible);
  // The backdrop fades and the sheet rises from below the screen. Opacity and translate only.
  const backdropStyle = useAnimatedStyle(() => ({ opacity: progress.value }));
  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: (1 - progress.value) * height }],
  }));

  if (!present) return null;

  return (
    <Modal visible transparent animationType="none" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.fill}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Animated.View style={[styles.backdrop, backdropStyle]}>
          <Pressable
            accessibilityLabel="Dismiss"
            accessibilityRole="button"
            style={[styles.backdrop, { backgroundColor: colors.overlay }]}
            onPress={onClose}
          />
        </Animated.View>
        <Animated.View
          accessibilityViewIsModal
          style={[
            styles.sheet,
            tall && styles.tall,
            { backgroundColor: colors.background, borderColor: colors.border },
            sheetStyle,
          ]}
        >
          <View style={[styles.grabber, { backgroundColor: colors.border }]} />
          <View style={styles.header}>
            <Text variant="title" accessibilityRole="header" style={styles.title} numberOfLines={1}>
              {title}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close"
              onPress={onClose}
              hitSlop={spacing.sm}
              style={({ pressed }) => [
                styles.close,
                { backgroundColor: colors.surfaceAlt },
                pressed && styles.pressed,
              ]}
            >
              <Text variant="label" color="textSecondary">
                ✕
              </Text>
            </Pressable>
          </View>
          <View style={[styles.body, tall && styles.bodyTall]}>{children}</View>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, justifyContent: 'flex-end', alignItems: 'center' },
  backdrop: { ...StyleSheet.absoluteFill },
  sheet: {
    // A definite width keeps scrolling rows and long text from widening the
    // sheet past the screen on web. `overflow: hidden` clips anything that tries.
    width: '100%',
    maxWidth: SHEET_MAX_WIDTH,
    maxHeight: '92%',
    overflow: 'hidden',
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    borderWidth: 1,
    borderBottomWidth: 0,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.lg,
    gap: spacing.md,
  },
  tall: { height: '92%' },
  grabber: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: radius.pill,
    marginTop: spacing.sm,
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  title: { flex: 1 },
  close: {
    width: compactTouchTarget,
    height: compactTouchTarget,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.7 },
  // `minHeight: 0` lets a flexible child (a list) shrink instead of pushing the sheet taller.
  body: { flexShrink: 1, minHeight: 0, minWidth: 0, gap: spacing.md },
  bodyTall: { flex: 1 },
});
