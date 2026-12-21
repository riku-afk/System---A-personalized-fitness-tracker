import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

/** Fire and forget: a missing motor, the web or a muted phone must never break a tap. */
function fire(run: () => Promise<void> | void) {
  if (Platform.OS === 'web') return;
  try {
    void Promise.resolve(run()).catch(() => undefined);
  } catch {
    // No haptics on this device.
  }
}

export const haptics = {
  /** A light tap: a set ticked or unticked, a rest adjusted. */
  tap: () => fire(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)),
  /** A short "done": the last set of an exercise. */
  success: () => fire(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
};
