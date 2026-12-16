import { MyAvatar } from '@/features/avatars/components/MyAvatar';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Platform, StyleSheet, Switch, View } from 'react-native';

import { Button, Screen, ScreenHeader, SegmentedControl, Text } from '@/components/ui';
import { getCurrentUser, hasPasswordLogin, signOutUser } from '@/features/auth/api';
import { authErrorMessage } from '@/features/auth/errors';
import type { ThemePreference } from '@/features/auth/types';
import { GuestLeftoverNotice, GuestNotice } from '@/features/guest/components/GuestNotice';
import { isGuestUid } from '@/features/guest/guestUser';
import { updatePetMeta } from '@/features/pet/api';
import { RenameSheet } from '@/features/pet/RenameSheet';
import { SettingsGroup, SettingsLink } from '@/features/settings/components/SettingsGroup';
import { TimeField } from '@/features/settings/components/TimeField';
import { updateSettings } from '@/features/settings/api';
import { requestReminderPermission, syncReminders } from '@/features/settings/notifications';
import { DEFAULT_REMINDER_TIME } from '@/features/settings/reminders';
import { SyncGroup } from '@/features/sync/components/SyncGroup';
import { SETTINGS_PASSWORD_HREF, SETTINGS_PROFILE_HREF, TERMS_HREF } from '@/lib/routes';
import { showError, showSuccess } from '@/lib/toast';
import { useAuthStore } from '@/store/auth';
import { useGuestStore } from '@/store/guest';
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

  const notifications = profile?.settings.notifications ?? false;
  const reminderTime = profile?.settings.reminderTime ?? DEFAULT_REMINDER_TIME;
  const guest = isGuestUid(uid);
  const guestLeftover = useGuestStore((s) => !guest && s.profile !== null);
  const canChangePassword = !guest && hasPasswordLogin(getCurrentUser());
  const remindersUnavailable = Platform.OS === 'web';
  const pet = profile?.pet ?? null;
  const [renaming, setRenaming] = useState(false);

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

  const renamePet = async (name: string) => {
    if (!uid) return;
    try {
      await updatePetMeta(uid, { name });
      setRenaming(false);
      showSuccess('Renamed', `Say hi to ${name.trim()}.`);
    } catch {
      showError('Could not rename Pip', 'Check your connection and try again.');
    }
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
      <ScreenHeader eyebrow="Preferences" title="Settings" trailing={<MyAvatar size={56} />} />

      {guest ? <GuestNotice /> : null}
      {guestLeftover ? <GuestLeftoverNotice /> : null}
      <SyncGroup />

      <SettingsGroup title="Account">
        <SettingsLink
          title="Edit profile"
          detail={
            guest
              ? (profile?.username ?? '')
              : `${profile?.username ?? ''} · ${profile?.email ?? ''}`
          }
          onPress={() => router.push(SETTINGS_PROFILE_HREF)}
        />
        {pet ? (
          <SettingsLink title="Rename Pip" detail={pet.name} onPress={() => setRenaming(true)} />
        ) : null}
        {canChangePassword ? (
          <SettingsLink
            title="Change password"
            onPress={() => router.push(SETTINGS_PASSWORD_HREF)}
          />
        ) : null}
      </SettingsGroup>

      <SettingsGroup title="Appearance">
        <SegmentedControl label="Theme" options={THEME_OPTIONS} value={mode} onChange={onTheme} />
      </SettingsGroup>

      <SettingsGroup title="Reminders">
        <View style={styles.switchRow}>
          <View style={styles.switchText}>
            <Text variant="label">Workout reminders</Text>
            <Text variant="caption" color="textSecondary">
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
      </SettingsGroup>

      <SettingsGroup title="Privacy and support">
        <SettingsLink
          title="Privacy Policy"
          detail="Account and training data"
          onPress={() => router.push('/privacy')}
        />
        <SettingsLink
          title="Terms of Service"
          detail="Using System"
          onPress={() => router.push(TERMS_HREF)}
        />
      </SettingsGroup>

      {guest ? null : (
        <Button title="Log out" variant="secondary" onPress={() => void onLogout()} />
      )}

      {pet ? (
        <RenameSheet
          visible={renaming}
          current={pet.name}
          onSave={renamePet}
          onClose={() => setRenaming(false)}
        />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  switchText: { flex: 1, gap: spacing.xs },
});
