import { act, renderHook } from '@testing-library/react-native';

import { usePagination } from './usePagination';

const items = Array.from({ length: 23 }, (_, i) => i);

describe('usePagination', () => {
  it('starts on page 1 with the first page of items', async () => {
    const { result } = await renderHook(() => usePagination(items, 10));
    expect(result.current.page).toBe(1);
    expect(result.current.pageCount).toBe(3);
    expect(result.current.pageItems).toEqual(items.slice(0, 10));
  });

  it('moves between pages and gives a short last page', async () => {
    const { result } = await renderHook(() => usePagination(items, 10));
    await act(async () => result.current.setPage(3));
    expect(result.current.pageItems).toEqual([20, 21, 22]);
  });

  it('keeps the page in range', async () => {
    const { result } = await renderHook(() => usePagination(items, 10));
    await act(async () => result.current.setPage(99));
    expect(result.current.page).toBe(3);
    await act(async () => result.current.setPage(-4));
    expect(result.current.page).toBe(1);
  });

  it('shows the last page when the list shrinks below the current one', async () => {
    const { result, rerender } = await renderHook(
      ({ list }: { list: number[] }) => usePagination(list, 10),
      { initialProps: { list: items } },
    );
    await act(async () => result.current.setPage(3));
    await rerender({ list: items.slice(0, 12) });
    expect(result.current.page).toBe(2);
    expect(result.current.pageItems).toEqual([10, 11]);
  });

  it('goes back to page 1 when the reset key changes', async () => {
    const { result, rerender } = await renderHook(
      ({ tab }: { tab: string }) => usePagination(items, 10, tab),
      { initialProps: { tab: 'a' } },
    );
    await act(async () => result.current.setPage(2));
    expect(result.current.page).toBe(2);
    await rerender({ tab: 'b' });
    expect(result.current.page).toBe(1);
  });

  it('has one empty page for an empty list', async () => {
    const { result } = await renderHook(() => usePagination([], 10));
    expect(result.current).toMatchObject({ page: 1, pageCount: 1, pageItems: [] });
  });
});
