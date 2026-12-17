import { act, renderHook } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { ScreenScrollContext, type ScreenScroll } from '@/components/ui/Screen';
import { useInfiniteList } from '@/lib/useInfiniteList';

const items = Array.from({ length: 20 }, (_, i) => i + 1);

/** A stand-in for a scrolling Screen whose metrics and events the test controls. */
function fakeScreen(metrics = { offset: 0, viewport: 800, content: 3000 }) {
  const scrollListeners = new Set<() => void>();
  const contentListeners = new Set<() => void>();
  const api: ScreenScroll = {
    getOffset: () => metrics.offset,
    measure: () => undefined,
    scrollTo: () => undefined,
    setScrollLocked: () => undefined,
    getMetrics: () => ({ ...metrics }),
    onScroll: (l) => {
      scrollListeners.add(l);
      return () => void scrollListeners.delete(l);
    },
    onContentChange: (l) => {
      contentListeners.add(l);
      return () => void contentListeners.delete(l);
    },
  };
  const wrapper = ({ children }: { children: ReactNode }) => (
    <ScreenScrollContext.Provider value={api}>{children}</ScreenScrollContext.Provider>
  );
  return {
    wrapper,
    scrollTo: async (offset: number) => {
      metrics.offset = offset;
      await act(async () => scrollListeners.forEach((l) => l()));
    },
    growTo: async (content: number) => {
      metrics.content = content;
      await act(async () => contentListeners.forEach((l) => l()));
    },
  };
}

describe('useInfiniteList', () => {
  it('starts with one batch and loads the next near the end', async () => {
    const screen = fakeScreen();
    const { result } = await renderHook(() => useInfiniteList(items, 5), {
      wrapper: screen.wrapper,
    });
    expect(result.current.visible).toHaveLength(5);
    expect(result.current.hasMore).toBe(true);

    // Far from the end of 3000 dp of content: nothing more.
    await screen.scrollTo(100);
    expect(result.current.visible).toHaveLength(5);

    // Within 600 dp of the end.
    await screen.scrollTo(1700);
    expect(result.current.visible).toHaveLength(10);
  });

  it('keeps loading while the content is too short to scroll, then stops', async () => {
    const screen = fakeScreen({ offset: 0, viewport: 800, content: 500 });
    const { result } = await renderHook(() => useInfiniteList(items, 5), {
      wrapper: screen.wrapper,
    });
    await screen.growTo(500);
    expect(result.current.visible.length).toBeGreaterThan(5);

    for (let i = 0; i < 6; i++) await screen.growTo(500);
    expect(result.current.visible).toHaveLength(20);
    expect(result.current.hasMore).toBe(false);
  });

  it('shows everything of a short list straight away and shrinks with it', async () => {
    const screen = fakeScreen();
    const { result, rerender } = await renderHook(
      ({ list }: { list: number[] }) => useInfiniteList(list, 5),
      { wrapper: screen.wrapper, initialProps: { list: [1, 2, 3] } },
    );
    expect(result.current.visible).toEqual([1, 2, 3]);
    expect(result.current.hasMore).toBe(false);
    await rerender({ list: [1, 2] });
    expect(result.current.visible).toEqual([1, 2]);
  });

  it('works outside a scrolling screen (loadMore by hand)', async () => {
    const { result } = await renderHook(() => useInfiniteList(items, 5));
    expect(result.current.visible).toHaveLength(5);
    await act(async () => result.current.loadMore());
    expect(result.current.visible).toHaveLength(10);
  });
});
