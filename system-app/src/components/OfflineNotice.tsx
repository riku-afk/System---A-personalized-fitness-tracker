import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/Text';
import { isGuestUid } from '@/features/guest/guestUser';
import { useOffline } from '@/lib/useOnline';
import { useAuthStore } from '@/store/auth';
import { spacing, useTheme } from '@/theme';

/** A slim bar shown at the top of every screen while there is no connection. */
export function OfflineNotice() {
  const offline = useOffline();
  // A guest saves on this phone, so there is nothing to wait for.
  const guest = useAuthStore((s) => isGuestUid(s.user?.uid));
  const { colors } = useTheme();
  if (!offline || guest) return null;

  return (
    <View
      accessible
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      accessibilityLabel="You are offline. Saving needs a connection."
      style={[styles.bar, { backgroundColor: colors.warning }]}
    >
      <Text variant="label" style={{ color: colors.background }}>
        You are offline. Saving needs a connection.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { paddingVertical: spacing.xs, paddingHorizontal: spacing.lg, alignItems: 'center' },
});
