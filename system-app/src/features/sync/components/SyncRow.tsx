import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, Glyph, Text } from '@/components/ui';
import { isGuestUid } from '@/features/guest/guestUser';
import { SettingsBlock, SettingsStatus } from '@/features/settings/components/SettingsGroup';
import { pendingFor, useOutboxStore } from '@/features/sync/outbox';
import { syncPendingWorkouts } from '@/features/sync/syncWorkouts';
import { showInfo, showSuccess } from '@/lib/toast';
import { useOffline } from '@/lib/useOnline';
import { useAuthStore } from '@/store/auth';
import { fontFamilies, spacing, useTheme } from '@/theme';

/**
 * The sync row of the Data group. Says everything is in the account, or how many workouts are
 * still on this device, with a button to send them now. Nothing for guests: they have no account.
 */
export function SyncRow() {
  const { colors } = useTheme();
  const uid = useAuthStore((s) => s.user?.uid);
  const jobs = useOutboxStore((s) => s.jobs);
  const offline = useOffline();
  const [syncing, setSyncing] = useState(false);

  const waiting = pendingFor(jobs, uid);
  if (!uid || isGuestUid(uid)) return null;
  const failed = waiting.some((job) => job.attempts > 0 && job.lastError !== null);

  const syncNow = async () => {
    setSyncing(true);
    try {
      const { synced, remaining } = await syncPendingWorkouts(uid, { force: true });
      if (remaining === 0) showSuccess('All workouts synced');
      else if (synced.length > 0) showInfo(`${remaining} still waiting`, 'We will keep trying.');
      else
        showInfo(
          'Could not sync yet',
          'Your workouts are safe on this device. We will keep trying.',
        );
    } finally {
      setSyncing(false);
    }
  };

  if (waiting.length === 0) {
    return (
      <SettingsStatus
        title="Sync"
        caption="All workouts saved to your account"
        status={
          <View style={styles.ok} accessibilityLabel="Up to date">
            <Glyph name="check" size={16} color={colors.success} />
            <Text style={{ color: colors.success }}>Up to date</Text>
          </View>
        }
      />
    );
  }

  return (
    <SettingsBlock>
      <Text style={styles.title}>
        {waiting.length === 1 ? '1 workout' : `${waiting.length} workouts`} waiting to sync
      </Text>
      <Text variant="caption" color="textSecondary">
        {offline ? 'You are offline. ' : failed ? 'The last attempt did not go through. ' : ''}
        {waiting.length === 1 ? 'It is' : 'They are'} saved on this device and sync by themselves
        when there is a connection. If you log out first, they stay here until you log in again.
      </Text>
      <Button
        title="Sync now"
        variant="secondary"
        loading={syncing}
        disabled={offline}
        onPress={() => void syncNow()}
      />
    </SettingsBlock>
  );
}

const styles = StyleSheet.create({
  ok: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  title: { fontSize: 15.5, lineHeight: 21, fontFamily: fontFamilies.medium },
});
