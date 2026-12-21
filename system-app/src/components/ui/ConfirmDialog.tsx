import { Modal, Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';

import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { useModalPresence } from '@/components/ui/useModalPresence';
import { radius, spacing, useTheme } from '@/theme';
import { motion } from '@/theme/motion';

export interface ConfirmDialogProps {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel?: string;
  /** Style the confirm button as destructive. */
  destructive?: boolean;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/** In-app confirmation (`Alert.alert` does nothing on web). */
export function ConfirmDialog({
  visible,
  title,
  message,
  confirmLabel,
  cancelLabel = 'Cancel',
  destructive = false,
  loading = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const { colors } = useTheme();
  const { present, progress } = useModalPresence(visible);
  // The backdrop fades; the dialog fades and grows a little. Opacity and scale only.
  const backdropStyle = useAnimatedStyle(() => ({ opacity: progress.value }));
  const dialogStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [
      { scale: motion.modal.dialogFrom + (1 - motion.modal.dialogFrom) * progress.value },
    ],
  }));

  if (!present) return null;

  return (
    <Modal visible transparent animationType="none" onRequestClose={onCancel}>
      <View style={styles.center}>
        <Animated.View
          style={[StyleSheet.absoluteFill, { backgroundColor: colors.overlay }, backdropStyle]}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={cancelLabel}
          style={StyleSheet.absoluteFill}
          onPress={onCancel}
        />
        <Animated.View
          accessibilityViewIsModal
          style={[
            styles.dialog,
            { backgroundColor: colors.surface, borderColor: colors.border },
            dialogStyle,
          ]}
        >
          <Text variant="heading" accessibilityRole="header">
            {title}
          </Text>
          <Text color="textSecondary">{message}</Text>
          <View style={styles.actions}>
            <Button title={cancelLabel} variant="secondary" onPress={onCancel} disabled={loading} />
            <Button
              title={confirmLabel}
              variant={destructive ? 'danger' : 'primary'}
              onPress={onConfirm}
              loading={loading}
            />
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  dialog: {
    width: '100%',
    maxWidth: 420,
    padding: spacing.xl,
    gap: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
  },
  actions: { gap: spacing.sm, marginTop: spacing.sm },
});
