import { useState } from 'react';
import type { NativeScrollEvent, NativeSyntheticEvent } from 'react-native';

/** Start loading the next batch when this close (dp) to the end of the content. */
export const LOAD_MORE_DISTANCE = 600;

export interface InfiniteList<T> {
  /** The items loaded so far. */
  visible: T[];
  hasMore: boolean;
  loadMore: () => void;
  /** True when a scroll position is close enough to the end to need the next batch. */
  isNearEnd: (event: NativeScrollEvent) => boolean;
}

/**
 * Reveals a long list a batch at a time. Call `loadMore` as the user nears the end of the
 * scroll view (see `isNearEnd`) and once more whenever the content is too short to scroll.
 * If the list shrinks, only what is left is shown; nothing is reloaded.
 */
export function useInfiniteList<T>(items: readonly T[], batchSize: number): InfiniteList<T> {
  const [count, setCount] = useState(batchSize);
  const shown = Math.min(count, items.length);

  return {
    visible: items.slice(0, shown),
    hasMore: shown < items.length,
    loadMore: () =>
      setCount((current) => (current >= items.length ? current : current + batchSize)),
    isNearEnd: ({ contentOffset, contentSize, layoutMeasurement }) =>
      contentSize.height - contentOffset.y - layoutMeasurement.height < LOAD_MORE_DISTANCE,
  };
}

export type ScrollEvent = NativeSyntheticEvent<NativeScrollEvent>;
