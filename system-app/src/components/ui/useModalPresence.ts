import { useEffect, useState } from 'react';
import {
  Easing,
  useSharedValue,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { motion } from '@/theme/motion';

/**
 * Drives a sheet or dialog opening and closing. `progress` runs 0 → 1 as it opens (a spring that
 * never overshoots) and back to 0 as it closes. `present` stays true through the closing
 * animation, so render the modal while it is true and the exit can play.
 *
 * Interruptible: opening again mid-close picks the spring up from wherever it is.
 */
export function useModalPresence(visible: boolean): {
  present: boolean;
  progress: SharedValue<number>;
} {
  const progress = useSharedValue(0);
  // True while visible, and through the exit animation after it.
  const [shown, setShown] = useState(visible);
  if (visible && !shown) setShown(true);

  useEffect(() => {
    if (visible) {
      progress.value = withSpring(1, {
        damping: motion.modal.damping,
        stiffness: motion.modal.stiffness,
        overshootClamping: true,
      });
      return;
    }
    progress.value = withTiming(0, {
      duration: motion.modal.exitMs,
      easing: Easing.in(Easing.quad),
    });
    const id = setTimeout(() => setShown(false), motion.modal.exitMs);
    return () => clearTimeout(id);
  }, [visible, progress]);

  return { present: visible || (shown && motion.modal.exitMs > 0), progress };
}
