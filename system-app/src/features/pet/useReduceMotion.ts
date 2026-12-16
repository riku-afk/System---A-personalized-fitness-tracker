import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

import { usePetMotionStore } from '@/store/petMotion';

/** True when the phone asks for less motion. Assumed true until the phone has answered. */
export function useSystemReduceMotion(): boolean {
  const [reduce, setReduce] = useState(true);

  useEffect(() => {
    let live = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => live && setReduce(enabled))
      .catch(() => undefined);
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduce);
    return () => {
      live = false;
      subscription.remove();
    };
  }, []);

  return reduce;
}

/** Whether Pip should hold still: the phone asks for less motion and the user has not overridden it. */
export function useReduceMotion(): boolean {
  const system = useSystemReduceMotion();
  const alwaysAnimate = usePetMotionStore((s) => s.alwaysAnimate);
  return system && !alwaysAnimate;
}
