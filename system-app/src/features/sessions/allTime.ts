import { useEffect, useState } from 'react';

import { fetchAllSessions, HISTORY_LIMIT } from '@/features/sessions/api';
import type { Session } from '@/features/sessions/logic';

/** Everything in a set of workouts added up. */
export interface SessionTotals {
  workouts: number;
  sets: number;
  /** Kilograms lifted. */
  volume: number;
  seconds: number;
}

export function sumSessions(sessions: readonly Session[]): SessionTotals {
  return {
    workouts: sessions.length,
    sets: sessions.reduce((sum, s) => sum + s.totalSets, 0),
    volume: sessions.reduce((sum, s) => sum + s.totalVolume, 0),
    seconds: sessions.reduce((sum, s) => sum + Math.max(0, (s.endedAt - s.startedAt) / 1000), 0),
  };
}

/**
 * Totals over the whole history. History streams only the latest `HISTORY_LIMIT` workouts, so
 * while fewer than that are loaded they are all there is and no extra read is made. Once the
 * limit is reached the rest are read once, and again when a workout is added or deleted. Until
 * that arrives (or if it fails) the loaded workouts are summed.
 */
export function useAllTimeTotals(uid: string | undefined, loaded: readonly Session[]) {
  const mayHaveMore = loaded.length >= HISTORY_LIMIT;
  // Changes when a workout is added or deleted.
  const key = `${uid}:${loaded.length}:${loaded[0]?.id ?? ''}`;
  const [fetched, setFetched] = useState<{ key: string; totals: SessionTotals } | null>(null);

  useEffect(() => {
    if (!uid || !mayHaveMore) return;
    let live = true;
    fetchAllSessions(uid).then(
      (all) => {
        if (live) setFetched({ key, totals: sumSessions(all) });
      },
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, [uid, mayHaveMore, key]);

  const everything = mayHaveMore && fetched?.key === key ? fetched.totals : null;
  const shown = sumSessions(loaded);
  return { totals: everything ?? shown, complete: !mayHaveMore || everything !== null };
}
