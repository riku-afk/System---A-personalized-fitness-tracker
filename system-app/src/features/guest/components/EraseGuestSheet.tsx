import { useState } from 'react';
import { View } from 'react-native';

import { Button, Card, ModalSheet, Text } from '@/components/ui';
import { eraseGuestData } from '@/features/guest/localApi';
import { GUEST_UID } from '@/features/guest/guestUser';
import { syncReminders } from '@/features/settings/notifications';
import { showSuccess } from '@/lib/toast';
import { clearActiveSessionFor, resetUserStores } from '@/store/reset';
import { spacing, useTheme } from '@/theme';

export interface EraseGuestSheetProps {
  visible: boolean;
  onClose: () => void;
}

/** Confirms, then removes the guest account and everything in it from this phone. */
export function EraseGuestSheet({ visible, onClose }: EraseGuestSheetProps) {
  const { colors } = useTheme();
  const [busy, setBusy] = useState(false);

  const erase = async () => {
    setBusy(true);
    try {
      await syncReminders(null);
      clearActiveSessionFor(GUEST_UID);
      eraseGuestData();
      resetUserStores();
      showSuccess('Guest data erased', 'Everything was removed from this phone.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalSheet
      visible={visible}
      title="Erase guest data"
      onClose={busy ? () => undefined : onClose}
    >
      <View style={{ gap: spacing.md }}>
        <Card style={{ borderColor: colors.danger }}>
          <Text variant="label" color="danger" accessibilityRole="alert">
            All your progress will be lost forever
          </Text>
          <Text color="textSecondary">
            Your profile, level and XP, weekly plan, workout history and badges are stored only on
            this phone. Once erased, nobody can bring them back.
          </Text>
        </Card>
        <Button
          title="Erase everything"
          variant="danger"
          loading={busy}
          onPress={() => void erase()}
        />
        <Button title="Cancel" variant="ghost" disabled={busy} onPress={onClose} />
      </View>
    </ModalSheet>
  );
}
