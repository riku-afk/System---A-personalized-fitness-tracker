import { restView, workoutView, type RestView, type WorkoutView } from './model';
import type { ActiveSession } from '@/features/sessions/logic';

/**
 * What the controller needs from the platform. The real one wraps the native notification
 * library (Android only); tests use a fake, so none of this logic needs a device.
 */
export interface LiveNotificationDriver {
  /** False on web, iOS and in Expo Go: the feature is then hidden and the controller does nothing. */
  isSupported: () => boolean;
  /** Asks for the notification permission (a no-op that resolves true when already granted). */
  requestPermission: () => Promise<boolean>;
  showWorkout: (view: WorkoutView) => Promise<void>;
  /** Shows the countdown and schedules the buzz for when it ends. */
  showRest: (view: RestView) => Promise<void>;
  cancelRest: () => Promise<void>;
  cancelAll: () => Promise<void>;
}

export interface LiveNotificationController {
  /** Brings the notifications in line with the workout. Safe to call as often as you like. */
  sync: (session: ActiveSession | null, enabled: boolean, now?: number) => Promise<void>;
}

/**
 * Keeps the notifications matching the workout: posts when something changed, never twice for the
 * same thing, and removes everything when the workout ends or the setting goes off. Calls to the
 * driver run one after another, so a quick tick then skip cannot overtake itself.
 */
export function createLiveNotificationController(
  driver: LiveNotificationDriver,
): LiveNotificationController {
  let queue: Promise<void> = Promise.resolve();
  let shown = false;
  let workoutKey: string | null = null;
  let restKey: number | null = null;
  // The workout the permission was asked for, so a "no" is not asked again on every tick.
  let askedFor: string | null = null;
  let granted = false;

  const run = async (session: ActiveSession | null, enabled: boolean, now: number) => {
    if (!driver.isSupported()) return;

    if (!session || !enabled) {
      if (shown) {
        shown = false;
        workoutKey = null;
        restKey = null;
        await driver.cancelAll();
      }
      return;
    }

    if (askedFor !== session.id) {
      askedFor = session.id;
      granted = await driver.requestPermission();
    }
    if (!granted) return;

    const view = workoutView(session);
    const key = JSON.stringify(view);
    if (key !== workoutKey) {
      workoutKey = key;
      shown = true;
      await driver.showWorkout(view);
    }

    const rest = restView(session, now);
    const nextRestKey = rest ? rest.endsAt : null;
    if (nextRestKey !== restKey) {
      restKey = nextRestKey;
      if (rest) await driver.showRest(rest);
      else await driver.cancelRest();
    }
  };

  return {
    sync: (session, enabled, now = Date.now()) => {
      queue = queue.then(() => run(session, enabled, now)).catch(() => undefined);
      return queue;
    },
  };
}
