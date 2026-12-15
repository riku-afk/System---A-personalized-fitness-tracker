import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Platform, StyleSheet, Switch, View } from 'react-native';

import { Button, Card, Screen, SegmentedControl, Text } from '@/components/ui';
import { getCurrentUser, hasPasswordLogin, signOutUser } from '@/features/auth/api';
import { authErrorMessage } from '@/features/auth/errors';
import type { ThemePreference } from '@/features/auth/types';
import { DeleteAccountSheet } from '@/features/settings/components/DeleteAccountSheet';
import { TimeField } from '@/features/settings/components/TimeField';
import { updateSettings } from '@/features/settings/api';
import { requestReminderPermission, syncReminders } from '@/features/settings/notifications';
import { DEFAULT_REMINDER_TIME } from '@/features/settings/reminders';
import { SETTINGS_PASSWORD_HREF, SETTINGS_PROFILE_HREF, TERMS_HREF } from '@/lib/routes';
import { showError, showSuccess } from '@/lib/toast';
import { useAuthStore } from '@/store/auth';
import { resetUserStores } from '@/store/reset';
import { useThemeStore } from '@/store/theme';
import { useTheme, spacing } from '@/theme';

const THEME_OPTIONS = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
] as const;

export default function SettingsScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const uid = useAuthStore((s) => s.user?.uid);
  const profile = useAuthStore((s) => s.profile);
  const mode = useThemeStore((s) => s.mode);
  const setMode = useThemeStore((s) => s.setMode);
  const [deleting, setDeleting] = useState(false);

  const notifications = profile?.settings.notifications ?? false;
  const reminderTime = profile?.settings.reminderTime ?? DEFAULT_REMINDER_TIME;
  const canChangePassword = hasPasswordLogin(getCurrentUser());
  const remindersUnavailable = Platform.OS === 'web';

  const save = async (patch: Parameters<typeof updateSettings>[1], failure: string) => {
    if (!uid) return;
    try {
      await updateSettings(uid, patch);
    } catch (error) {
      showError(failure, authErrorMessage(error));
    }
  };

  const onTheme = (next: ThemePreference) => {
    setMode(next);
    void save({ theme: next }, 'Could not save theme');
  };

  const onToggleReminders = async (next: boolean) => {
    if (next) {
      const result = await requestReminderPermission();
      if (result === 'denied') {
        showError(
          'Notifications are off',
          'Allow notifications for System in your device settings, then try again.',
        );
        return;
      }
      if (result === 'unavailable') {
        showError('Reminders unavailable', 'Reminders are not available in this build of the app.');
        return;
      }
    }
    await save({ notifications: next }, 'Could not save reminder setting');
  };

  const onLogout = async () => {
    try {
      await signOutUser();
      await syncReminders(null);
      resetUserStores();
      showSuccess('Logged out');
    } catch (error) {
      showError('Could not log out', authErrorMessage(error));
    }
  };

  return (
    <Screen>
      <Text variant="title" accessibilityRole="header">
        Settings
      </Text>

      <Card>
        <Text variant="heading">Account</Text>
        <Text color="textSecondary">
          {profile?.username} · {profile?.email}
        </Text>
        <Button
          title="Edit profile"
          variant="secondary"
          onPress={() => router.push(SETTINGS_PROFILE_HREF)}
        />
        {canChangePassword ? (
          <Button
            title="Change password"
            variant="secondary"
            onPress={() => router.push(SETTINGS_PASSWORD_HREF)}
          />
        ) : null}
      </Card>

      <Card>
        <SegmentedControl label="Theme" options={THEME_OPTIONS} value={mode} onChange={onTheme} />
      </Card>

      <Card>
        <View style={styles.switchRow}>
          <View style={styles.switchText}>
            <Text variant="heading">Workout reminders</Text>
            <Text color="textSecondary">
              {remindersUnavailable
                ? 'Reminders work in the mobile app.'
                : 'A daily reminder on the days your plan has a workout.'}
            </Text>
          </View>
          <Switch
            accessibilityLabel="Workout reminders"
            value={notifications}
            disabled={remindersUnavailable}
            onValueChange={(next) => void onToggleReminders(next)}
            trackColor={{ true: colors.primary, false: colors.borderStrong }}
          />
        </View>
        {notifications && !remindersUnavailable ? (
          <TimeField
            label="Remind me at"
            value={reminderTime}
            onChange={(next) => void save({ reminderTime: next }, 'Could not save reminder time')}
          />
        ) : null}
      </Card>

      <Card>
        <Text variant="heading">About</Text>
        <Button title="Privacy Policy" variant="ghost" onPress={() => router.push('/privacy')} />
        <Button title="Terms of Service" variant="ghost" onPress={() => router.push(TERMS_HREF)} />
      </Card>

      <Button title="Log out" variant="secondary" onPress={() => void onLogout()} />

      <Card>
        <Text variant="heading">Danger zone</Text>
        <Text color="textSecondary">
          Delete your account and everything stored with it. This cannot be undone.
        </Text>
        <Button title="Delete account" variant="danger" onPress={() => setDeleting(true)} />
      </Card>

      <DeleteAccountSheet visible={deleting} onClose={() => setDeleting(false)} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  switchText: { flex: 1, gap: spacing.xs },
});
