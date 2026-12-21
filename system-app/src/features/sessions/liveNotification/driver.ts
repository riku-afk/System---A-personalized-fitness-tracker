import type { LiveNotificationDriver } from './controller';
import { createNotifyKitDriver, nativeNotificationsAvailable } from './notifyKitDriver';

/**
 * Does nothing and reports itself unsupported, so the app runs (and the feature stays hidden)
 * where the native notification library is missing: web, iOS and Expo Go.
 */
export const unsupportedDriver: LiveNotificationDriver = {
  isSupported: () => false,
  requestPermission: async () => false,
  showWorkout: async () => undefined,
  showRest: async () => undefined,
  cancelRest: async () => undefined,
  cancelAll: async () => undefined,
};

/** The driver for this platform. */
export function createDriver(): LiveNotificationDriver {
  return nativeNotificationsAvailable() ? createNotifyKitDriver() : unsupportedDriver;
}
