import { createLiveNotificationController, type LiveNotificationController } from './controller';
import { createDriver } from './driver';
import { listenForegroundActions, registerBackgroundActions } from './notifyKitDriver';
import { applyLiveAction, type LiveAction } from './model';
import { useLiveNotificationStore } from '@/store/liveNotification';
import { useSessionStore } from '@/store/session';

let controller: LiveNotificationController | null = null;
let supported: boolean | null = null;

/** The one controller for this JavaScript runtime (the app's, or a background task's). */
export function getLiveController(): LiveNotificationController {
  controller ??= createLiveNotificationController(createDriver());
  return controller;
}

/** True where the workout notification can run, so Settings can hide the switch elsewhere. */
export function liveNotificationSupported(): boolean {
  supported ??= createDriver().isSupported();
  return supported;
}

/**
 * Runs a button press from a notification: the same change as in the app, then the notifications
 * are refreshed. This can run while the app is closed, so the saved workout and settings are read
 * from storage first.
 */
export async function runLiveAction(action: LiveAction, now: number = Date.now()): Promise<void> {
  if (!useSessionStore.persist.hasHydrated()) await useSessionStore.persist.rehydrate();
  if (!useLiveNotificationStore.persist.hasHydrated()) {
    await useLiveNotificationStore.persist.rehydrate();
  }
  const { enabled, restSeconds } = useLiveNotificationStore.getState();
  useSessionStore.getState().update((s) => applyLiveAction(s, action, now, restSeconds));
  await getLiveController().sync(useSessionStore.getState().session, enabled, now);
}

/** Starts listening for button presses made while the app is closed. Called once, from the entry file. */
export function registerLiveBackgroundHandler(): void {
  registerBackgroundActions((action) => runLiveAction(action));
}

/** Listens for button presses while the app is open. Returns a function that stops. */
export function listenForLiveActions(): () => void {
  return listenForegroundActions((action) => runLiveAction(action));
}
