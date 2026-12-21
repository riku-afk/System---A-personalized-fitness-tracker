import Constants, { ExecutionEnvironment } from 'expo-constants';
import { Platform } from 'react-native';
import type { NotifeeModule } from './notifyKitTypes';

import type { LiveNotificationDriver } from './controller';
import type { LiveAction } from './model';

/**
 * The Android driver, on top of react-native-notify-kit (the maintained fork of Notifee).
 *
 * - The workout notification is ongoing, silent, and shows the workout clock with the system's
 *   own chronometer, so nothing in JavaScript ticks.
 * - The rest notification counts down with the chronometer and removes itself when it ends
 *   (`timeoutAfter`). A second, scheduled notification buzzes at that moment.
 * - No foreground service: a notification stays up without one, and a button press wakes a short
 *   background task (see `registerBackgroundActions`).
 */

const WORKOUT_ID = 'workout';
const REST_ID = 'rest';
const REST_OVER_ID = 'rest-over';
const WORKOUT_CHANNEL = 'workout-live';
const REST_OVER_CHANNEL = 'rest-over';
/** Matches the icon generated from the config plugin in app.json. */
const SMALL_ICON = 'workout_small';
const COLOR = '#345518';
/** The "rest over" alert disappears by itself after this long if nobody touches it. */
const REST_OVER_TIMEOUT_MS = 2 * 60 * 1000;

const ACTION_IDS: readonly string[] = ['complete-set', 'skip-rest'] satisfies LiveAction[];

/** Android development and release builds only: web, iOS and Expo Go have no native module. */
export function nativeNotificationsAvailable(): boolean {
  return (
    Platform.OS === 'android' && Constants.executionEnvironment !== ExecutionEnvironment.StoreClient
  );
}

let cached: NotifeeModule | null | undefined;

/** Loads the library the first time it is needed, so other platforms never touch it. */
function load(): NotifeeModule | null {
  if (cached !== undefined) return cached;
  if (!nativeNotificationsAvailable()) return (cached = null);
  try {
    // Loaded lazily on purpose: importing it where the native module is missing would crash.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    cached = require('react-native-notify-kit') as NotifeeModule;
  } catch {
    cached = null;
  }
  return cached;
}

let channelsReady: Promise<void> | null = null;

function ensureChannels(lib: NotifeeModule): Promise<void> {
  channelsReady ??= (async () => {
    const { default: notifee, AndroidImportance } = lib;
    await notifee.createChannel({
      id: WORKOUT_CHANNEL,
      name: 'Workout in progress',
      importance: AndroidImportance.LOW,
    });
    await notifee.createChannel({
      id: REST_OVER_CHANNEL,
      name: 'Rest finished',
      importance: AndroidImportance.HIGH,
      vibration: true,
    });
  })();
  return channelsReady;
}

export function createNotifyKitDriver(): LiveNotificationDriver {
  return {
    isSupported: () => load() !== null,

    requestPermission: async () => {
      const lib = load();
      if (!lib) return false;
      const settings = await lib.default.requestPermission();
      return settings.authorizationStatus === lib.AuthorizationStatus.AUTHORIZED;
    },

    showWorkout: async (view) => {
      const lib = load();
      if (!lib) return;
      await ensureChannels(lib);
      await lib.default.displayNotification({
        id: WORKOUT_ID,
        title: view.title,
        body: view.body,
        android: {
          channelId: WORKOUT_CHANNEL,
          smallIcon: SMALL_ICON,
          color: COLOR,
          ongoing: true,
          onlyAlertOnce: true,
          showChronometer: true,
          timestamp: view.startedAt,
          // Tapping the notification itself opens the app.
          pressAction: { id: 'default', launchActivity: 'default' },
          actions: view.canComplete
            ? [{ title: 'Complete set', pressAction: { id: 'complete-set' } }]
            : [],
        },
      });
    },

    showRest: async (view) => {
      const lib = load();
      if (!lib) return;
      await ensureChannels(lib);
      const { default: notifee, AlarmType, TriggerType } = lib;
      const now = Date.now();
      const left = Math.max(1000, view.endsAt - now);

      // A new rest replaces the old countdown, its scheduled buzz and any alert still showing.
      await notifee.cancelTriggerNotification(REST_OVER_ID);
      await notifee.cancelDisplayedNotification(REST_OVER_ID);

      await notifee.displayNotification({
        id: REST_ID,
        title: view.title,
        body: view.body,
        android: {
          channelId: WORKOUT_CHANNEL,
          smallIcon: SMALL_ICON,
          color: COLOR,
          ongoing: true,
          onlyAlertOnce: true,
          showChronometer: true,
          chronometerDirection: 'down',
          timestamp: view.endsAt,
          timeoutAfter: left,
          pressAction: { id: 'default', launchActivity: 'default' },
          actions: [{ title: 'Skip rest', pressAction: { id: 'skip-rest' } }],
        },
      });

      // Inexact alarm: it can slip by a few seconds, but needs no exact-alarm permission.
      await notifee.createTriggerNotification(
        {
          id: REST_OVER_ID,
          title: 'Rest over',
          body: view.body,
          android: {
            channelId: REST_OVER_CHANNEL,
            smallIcon: SMALL_ICON,
            color: COLOR,
            autoCancel: true,
            timeoutAfter: REST_OVER_TIMEOUT_MS,
            vibrationPattern: [0, 250, 150, 250],
            pressAction: { id: 'default', launchActivity: 'default' },
          },
        },
        {
          type: TriggerType.TIMESTAMP,
          timestamp: view.endsAt,
          alarmManager: { type: AlarmType.SET_AND_ALLOW_WHILE_IDLE },
        },
      );
    },

    // Only the countdown and the scheduled buzz: an alert that already fired stays until read.
    cancelRest: async () => {
      const lib = load();
      if (!lib) return;
      await lib.default.cancelDisplayedNotification(REST_ID);
      await lib.default.cancelTriggerNotification(REST_OVER_ID);
    },

    cancelAll: async () => {
      const lib = load();
      if (!lib) return;
      await lib.default.cancelTriggerNotification(REST_OVER_ID);
      await lib.default.cancelNotification(WORKOUT_ID);
      await lib.default.cancelNotification(REST_ID);
      await lib.default.cancelNotification(REST_OVER_ID);
    },
  };
}

function actionOf(pressActionId: string | undefined): LiveAction | null {
  return pressActionId && ACTION_IDS.includes(pressActionId) ? (pressActionId as LiveAction) : null;
}

/**
 * Runs `handler` when a notification button is pressed while the app is closed or in the
 * background. Call it once, at start-up, from the app's entry file.
 */
export function registerBackgroundActions(handler: (action: LiveAction) => Promise<void>): void {
  const lib = load();
  if (!lib) return;
  lib.default.onBackgroundEvent(async ({ type, detail }) => {
    if (type !== lib.EventType.ACTION_PRESS) return;
    const action = actionOf(detail.pressAction?.id);
    if (action) await handler(action);
  });
}

/** The same, while the app is open. Returns a function that stops listening. */
export function listenForegroundActions(
  handler: (action: LiveAction) => Promise<void>,
): () => void {
  const lib = load();
  if (!lib) return () => undefined;
  return lib.default.onForegroundEvent(({ type, detail }) => {
    if (type !== lib.EventType.ACTION_PRESS) return;
    const action = actionOf(detail.pressAction?.id);
    if (action) void handler(action);
  });
}
