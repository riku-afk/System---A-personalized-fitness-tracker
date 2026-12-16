import { useEffect, useState } from 'react';

import { preloadImages } from '@/lib/preloadImages';

/** The longest the splash screen waits for pictures: a slow or failing one must not trap the user. */
export const PRELOAD_TIMEOUT_MS = 2500;

/** True once the bundled pictures are decoded (or after `PRELOAD_TIMEOUT_MS`, whichever is first). */
export function useImagesPreloaded(): boolean {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let active = true;
    const done = () => {
      if (active) setReady(true);
    };
    const timer = setTimeout(done, PRELOAD_TIMEOUT_MS);
    void preloadImages().then(done);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, []);
  return ready;
}
