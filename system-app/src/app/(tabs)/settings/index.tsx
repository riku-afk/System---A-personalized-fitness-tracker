import { MyAvatar } from '@/features/avatars/components/MyAvatar';
import { liveNotificationSupported } from '@/features/sessions/liveNotification/live';
import { playSfx } from '@/features/sound/sfx';
import { useLiveNotificationStore } from '@/store/liveNotification';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import Constants from 'expo-constants';

import { PressableScale } from '@/components/ui/PressableScale';
import { Card, Screen, ScreenHeader, SegmentedControl, Text } from '@/components/ui';
import { levelProgress } from '@/features/gamification/levels';
import { getCurrentUser, hasPasswordLogin, signOutUser } from '@/features/auth/api';
import { authErrorMessage } from '@/features/auth/errors';
import type { ThemePreference } from '@/features/auth/types';
import { GuestLeftoverNotice, GuestNotice } from '@/features/guest/components/GuestNotice';
import { isGuestUid } from '@/features/guest/guestUser';
import { updatePetMeta } from '@/features/pet/api';
import { RenameSheet } from '@/features/pet/RenameSheet';
import {
  SettingsAction,
  SettingsBlock,
  SettingsChoice,
  SettingsGroup,
  SettingsLink,
  SettingsSwitch,
} from '@/features/settings/components/SettingsGroup';
import { TimeField } from '@/features/settings/components/TimeField';
import { updateSettings } from '@/features/settings/api';
import { requestReminderPermission, syncReminders } from '@/features/settings/notifications';
import { DEFAULT_REMINDER_TIME } from '@/features/settings/reminders';
import { DEFAULT_REST_SECONDS } from '@/lib/schemas';
import { SyncRow } from '@/features/sync/components/SyncRow';
import { SETTINGS_PASSWORD_HREF, SETTINGS_PROFILE_HREF, TERMS_HREF } from '@/lib/routes';
import { showError, showSuccess } from '@/lib/toast';
import { useAuthStore } from '@/store/auth';
import { useGuestStore } from '@/store/guest';
import { usePetMotionStore } from '@/store/petMotion';
import { useSoundStore } from '@/store/sound';
import { resetUserStores } from '@/store/reset';
import { useThemeStore } from '@/store/theme';
import { compactTouchTarget, fontFamilies, radius, useTheme } from '@/theme';

const REST_OPTIONS = [
  { value: '60', label: '60s' },
  { value: '90', label: '90s' },
  { value: '120', label: '2 min' },
  { value: '180', label: '3 min' },
] as const;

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
  const alwaysAnimate = usePetMotionStore((s) => s.alwaysAnimate);
  const liveNotification = useLiveNotificationStore((s) => s.enabled);
  const setLiveNotification = useLiveNotificationStore((s) => s.setEnabled);
  const setAlwaysAnimate = usePetMotionStore((s) => s.setAlwaysAnimate);
  const soundOn = useSoundStore((s) => s.enabled);
  const setSoundOn = useSoundStore((s) => s.setEnabled);

  const xp = profile?.xp ?? 0;
  const level = levelProgress(xp);
  const notifications = profile?.settings.notifications ?? false;
  const restSeconds = profile?.settings.restSeconds ?? DEFAULT_REST_SECONDS;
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
      <ScreenHeader eyebrow="Account & app" title="Settings" />

      <Card style={styles.profile}>
        <MyAvatar size={56} />
        <View style={styles.profileText}>
          <Text style={styles.name} numberOfLines={1}>
            {profile?.username ?? ''}
          </Text>
          {guest || !profile?.email ? null : (
            <Text variant="caption" color="textSecondary" numberOfLines={1}>
              {profile.email}
            </Text>
          )}
          <Text variant="caption" color="textSecondary" style={styles.level}>
            {`Level ${level.level} · ${xp.toLocaleString('en-US')} XP`}
          </Text>
        </View>
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel="Edit profile"
          onPress={() => router.push(SETTINGS_PROFILE_HREF)}
          style={[styles.editPill, { backgroundColor: colors.surfaceAlt }]}
        >
          <Text style={styles.editText}>Edit</Text>
        </PressableScale>
      </Card>

      {guest ? <GuestNotice /> : null}
      {guestLeftover ? <GuestLeftoverNotice /> : null}

      <SettingsGroup title="Appearance">
        <SettingsChoice
          title="Theme"
          caption="Both themes use the same lime accent for “do this now”."
        >
          <SegmentedControl
            label="Theme"
            hideLabel
            options={THEME_OPTIONS}
            value={mode}
            onChange={onTheme}
          />
        </SettingsChoice>
      </SettingsGroup>

      <SettingsGroup title="Training">
        <SettingsSwitch
          title="Workout reminders"
          caption={
            remindersUnavailable
              ? 'Reminders work in the mobile app.'
              : 'A nudge on the days your plan has a workout'
          }
          value={notifications}
          disabled={remindersUnavailable}
          onValueChange={(next) => void onToggleReminders(next)}
        />
        <SettingsBlock>
          <TimeField
            label="Reminder time"
            value={reminderTime}
            disabled={!notifications || remindersUnavailable}
            onChange={(next) => void save({ reminderTime: next }, 'Could not save reminder time')}
          />
        </SettingsBlock>
        <SettingsChoice
          title="Rest between sets"
          caption="Ticking a set starts this countdown. You can still add or cut time while it runs."
        >
          <SegmentedControl
            label="Rest between sets"
            hideLabel
            options={REST_OPTIONS}
            value={REST_OPTIONS.find((o) => o.value === String(restSeconds))?.value}
            onChange={(next) =>
              void save({ restSeconds: Number(next) }, 'Could not save rest time')
            }
          />
        </SettingsChoice>
        {liveNotificationSupported() ? (
          <SettingsSwitch
            title="Workout notification"
            caption="Shows your current set and the rest countdown, with a Complete set button, while a workout is running"
            value={liveNotification}
            onValueChange={setLiveNotification}
          />
        ) : null}
      </SettingsGroup>

      {pet ? (
        <SettingsGroup title="Pip">
          <SettingsSwitch
            title="Always animate Pip"
            caption="Even when your phone reduces motion"
            value={alwaysAnimate}
            onValueChange={setAlwaysAnimate}
          />
          <SettingsSwitch
            title="Sound effects"
            caption="Pip's voice, treats and rewards. Follows your phone's silent switch."
            value={soundOn}
            onValueChange={(next) => {
              setSoundOn(next);
              // Say yes with a sound, so it is clear it works.
              if (next) playSfx('pip-happy', { volume: 0.7 });
            }}
          />
          <SettingsLink
            title="Name"
            accessibilityLabel="Rename Pip"
            value={pet.name}
            onPress={() => setRenaming(true)}
          />
        </SettingsGroup>
      ) : null}

      {canChangePassword ? (
        <SettingsGroup title="Account">
          <SettingsLink
            title="Change password"
            onPress={() => router.push(SETTINGS_PASSWORD_HREF)}
          />
        </SettingsGroup>
      ) : null}

      <SettingsGroup title="Data">
        <SyncRow />
        <SettingsLink title="Privacy Policy" onPress={() => router.push('/privacy')} />
        <SettingsLink title="Terms of Service" onPress={() => router.push(TERMS_HREF)} />
        {guest ? null : <SettingsAction title="Log out" danger onPress={() => void onLogout()} />}
      </SettingsGroup>

      <Text variant="caption" color="textSecondary" style={styles.version}>
        {`System · v${Constants.expoConfig?.version ?? '1'}`}
      </Text>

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
  profile: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14 },
  profileText: { flex: 1, gap: 1 },
  name: { fontSize: 18, lineHeight: 23, letterSpacing: -0.36, fontFamily: fontFamilies.bold },
  level: { fontSize: 13 },
  editPill: {
    minHeight: compactTouchTarget,
    paddingHorizontal: 14,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editText: { fontSize: 14, fontFamily: fontFamilies.bold },
  version: { textAlign: 'center', fontFamily: fontFamilies.mono, fontSize: 12 },
});
