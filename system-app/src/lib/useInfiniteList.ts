import { useEffect, useState } from 'react';

import { useScreenScroll } from '@/components/ui/Screen';

/** By default, start loading the next batch when this close (dp) to the end of the content. */
export const LOAD_MORE_DISTANCE = 600;

export interface InfiniteList<T> {
  /** The items loaded so far. */
  visible: T[];
  hasMore: boolean;
  loadMore: () => void;
}

/**
 * Reveals a long list a batch at a time as the surrounding scroll view scrolls (a `Screen`, or any ScrollView that provides `ScreenScrollContext`): the next batch
 * loads when the user nears the end, and keeps loading while the content is too short to
 * scroll. If the list shrinks, only what is left is shown.
 */
export function useInfiniteList<T>(
  items: readonly T[],
  batchSize: number,
  /** How close to the end (dp) the next batch starts loading. Use less in a short viewport. */
  distance: number = LOAD_MORE_DISTANCE,
): InfiniteList<T> {
  const scroll = useScreenScroll();
  const [count, setCount] = useState(batchSize);
  const total = items.length;
  const shown = Math.min(count, total);
  const hasMore = shown < total;

  useEffect(() => {
    if (!hasMore) return;
    const check = () => {
      const { offset, viewport, content } = scroll.getMetrics();
      // Nothing is laid out yet.
      if (viewport <= 0) return;
      if (content - offset - viewport < distance) {
        setCount((current) => (current >= total ? current : current + batchSize));
      }
    };
    check();
    const stopScroll = scroll.onScroll(check);
    const stopContent = scroll.onContentChange(check);
    return () => {
      stopScroll();
      stopContent();
    };
  }, [scroll, hasMore, total, batchSize, distance]);

  return {
    visible: items.slice(0, shown),
    hasMore,
    loadMore: () => setCount((current) => (current >= total ? current : current + batchSize)),
  };
}
