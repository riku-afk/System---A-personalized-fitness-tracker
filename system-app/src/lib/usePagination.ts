import { useState } from 'react';

export interface Pagination<T> {
  /** Current page, starting at 1. Always within range, even if the list shrinks. */
  page: number;
  pageCount: number;
  /** The items on the current page. */
  pageItems: T[];
  setPage: (page: number) => void;
}

/**
 * Splits a list into pages. A change of `resetKey` (a different tab, sort or
 * filter) goes back to page 1. If the list shrinks below the current page,
 * the last page is shown instead.
 */
export function usePagination<T>(
  items: readonly T[],
  pageSize: number,
  resetKey: string = '',
): Pagination<T> {
  const [state, setState] = useState({ key: resetKey, page: 1 });
  const pageCount = Math.max(1, Math.ceil(items.length / pageSize));
  // A new key starts over for good, so coming back to an old key does not bring the old page back.
  if (state.key !== resetKey) setState({ key: resetKey, page: 1 });
  const requested = state.key === resetKey ? state.page : 1;
  const page = Math.min(Math.max(1, requested), pageCount);

  return {
    page,
    pageCount,
    pageItems: items.slice((page - 1) * pageSize, page * pageSize),
    setPage: (next) => setState({ key: resetKey, page: next }),
  };
}
