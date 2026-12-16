import { useState } from 'react';
import { View } from 'react-native';

import { Button, Text } from '@/components/ui';
import { isGuestUid } from '@/features/guest/guestUser';
import { SettingsGroup } from '@/features/settings/components/SettingsGroup';
import { pendingFor, useOutboxStore } from '@/features/sync/outbox';
import { syncPendingWorkouts } from '@/features/sync/syncWorkouts';
import { showInfo, showSuccess } from '@/lib/toast';
import { useOffline } from '@/lib/useOnline';
import { useAuthStore } from '@/store/auth';
import { spacing } from '@/theme';

/** Settings group shown only while workouts are saved on this device but not in Firestore yet. */
export function SyncGroup() {
  const uid = useAuthStore((s) => s.user?.uid);
  const jobs = useOutboxStore((s) => s.jobs);
  const offline = useOffline();
  const [syncing, setSyncing] = useState(false);

  const waiting = pendingFor(jobs, uid);
  if (!uid || isGuestUid(uid) || waiting.length === 0) return null;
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

  return (
    <SettingsGroup title="Sync">
      <View style={{ gap: spacing.sm }}>
        <Text variant="label">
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
      </View>
    </SettingsGroup>
  );
}
