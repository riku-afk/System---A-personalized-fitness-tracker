import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { authErrorMessage } from '@/features/auth/errors';
import { fetchVotes, type VoteResult } from '@/features/splits/api';
import type { Split } from '@/features/splits/logic';
import { useVotesStore } from '@/store/votes';

interface Loaded {
  key: string;
  splits: Split[];
  error: string | null;
}

export interface SplitList {
  splits: Split[];
  loading: boolean;
  error: string | null;
  /** Writes a vote result back into the list without refetching. */
  applyVote: (id: string, result: VoteResult) => void;
}

/**
 * Loads a list of splits whenever the screen gains focus (so a split you just
 * created or reported shows up right away). `key` identifies what is being
 * shown: a change of key shows the loading state until the new list arrives.
 * `load` must be stable for a given key. With `uid` set, the user's votes on
 * the loaded splits are looked up too.
 */
export function useSplitList(
  key: string,
  load: () => Promise<Split[]>,
  uid: string | undefined,
  withVotes: boolean,
): SplitList {
  const [state, setState] = useState<Loaded | null>(null);

  useFocusEffect(
    useCallback(() => {
      let live = true;
      load().then(
        (splits) => {
          if (!live) return;
          setState({ key, splits, error: null });
          if (!withVotes || !uid) return;
          const { checked, merge } = useVotesStore.getState();
          const missing = splits.map((s) => s.id).filter((id) => !checked[id]);
          if (missing.length === 0) return;
          fetchVotes(uid, missing).then(
            (found) => merge(missing, found),
            () => undefined, // Votes are a nicety; the list still works without them.
          );
        },
        (error: unknown) => {
          if (live) setState({ key, splits: [], error: authErrorMessage(error) });
        },
      );
      return () => {
        live = false;
      };
    }, [key, load, uid, withVotes]),
  );

  const applyVote = useCallback((id: string, result: VoteResult) => {
    setState((current) =>
      current
        ? {
            ...current,
            splits: current.splits.map((split) =>
              split.id === id
                ? {
                    ...split,
                    upvotes: result.upvotes,
                    downvotes: result.downvotes,
                    score: result.score,
                  }
                : split,
            ),
          }
        : current,
    );
  }, []);

  const ready = state?.key === key;
  return {
    splits: ready ? state.splits : [],
    loading: !ready,
    error: ready ? state.error : null,
    applyVote,
  };
}
