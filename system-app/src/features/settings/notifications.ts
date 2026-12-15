import { Platform } from 'react-native';

import type { Reminder } from '@/features/settings/reminders';

/**
 * Local workout reminders through expo-notifications. The module is loaded on
 * demand so web, tests and development builds made before it was added keep
 * working: every function reports "unavailable" instead of throwing.
 */

export const REMINDER_CHANNEL_ID = 'workout-reminders';

type NotificationsModule = typeof import('expo-notifications');

let cached: NotificationsModule | null | undefined;

async function load(): Promise<NotificationsModule | null> {
  if (Platform.OS === 'web') return null;
  if (cached !== undefined) return cached;
  try {
    // A lazy require, not a top-level import: a build made before this module was added
    // throws here (caught below) instead of crashing the whole app at startup.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    cached = require('expo-notifications') as NotificationsModule;
  } catch {
    cached = null;
  }
  return cached;
}

/** Test hook: forget the cached module. */
export function resetNotificationsForTests(): void {
  cached = undefined;
}

export async function remindersSupported(): Promise<boolean> {
  return (await load()) !== null;
}

export type PermissionResult = 'granted' | 'denied' | 'unavailable';

/** Asks for permission (creating the Android channel first). Never throws. */
export async function requestReminderPermission(): Promise<PermissionResult> {
  const Notifications = await load();
  if (!Notifications) return 'unavailable';
  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(REMINDER_CHANNEL_ID, {
        name: 'Workout reminders',
        importance: Notifications.AndroidImportance.DEFAULT,
      });
    }
    const current = await Notifications.getPermissionsAsync();
    if (current.granted) return 'granted';
    const asked = await Notifications.requestPermissionsAsync();
    return asked.granted ? 'granted' : 'denied';
  } catch {
    return 'unavailable';
  }
}

export async function hasReminderPermission(): Promise<boolean> {
  const Notifications = await load();
  if (!Notifications) return false;
  try {
    return (await Notifications.getPermissionsAsync()).granted;
  } catch {
    return false;
  }
}

/** Replaces every scheduled reminder with `reminders`. An empty list just clears them. */
export async function scheduleReminders(reminders: readonly Reminder[]): Promise<void> {
  const Notifications = await load();
  if (!Notifications) return;
  await Notifications.cancelAllScheduledNotificationsAsync();
  for (const reminder of reminders) {
    await Notifications.scheduleNotificationAsync({
      content: { title: reminder.title, body: reminder.body },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
        weekday: reminder.weekday,
        hour: reminder.hour,
        minute: reminder.minute,
        channelId: REMINDER_CHANNEL_ID,
      },
    });
  }
}

export async function cancelReminders(): Promise<void> {
  const Notifications = await load();
  if (!Notifications) return;
  await Notifications.cancelAllScheduledNotificationsAsync();
}

let queue: Promise<void> = Promise.resolve();

/**
 * Makes the scheduled reminders match `reminders` (null = reminders off).
 * Calls are run one after another, so quick changes cannot interleave and
 * leave duplicates. Never throws. Without permission nothing is scheduled.
 */
export function syncReminders(reminders: readonly Reminder[] | null): Promise<void> {
  queue = queue.then(async () => {
    try {
      if (!reminders || !(await hasReminderPermission())) {
        await cancelReminders();
        return;
      }
      await scheduleReminders(reminders);
    } catch {
      // Reminders are a nicety; a scheduling failure must not break the app.
    }
  });
  return queue;
}
