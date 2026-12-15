import { create } from 'zustand';

import type { VoteMap, VoteValue } from '@/features/splits/logic';

/**
 * The signed-in user's votes on community splits. A vote is one read per split,
 * so ids that were already looked up are remembered and not fetched again.
 */
interface VotesState {
  votes: VoteMap;
  checked: Record<string, true>;
  /** Records the result of looking up `ids` (missing from `found` means no vote). */
  merge: (ids: readonly string[], found: VoteMap) => void;
  setVote: (id: string, value: VoteValue) => void;
  reset: () => void;
}

export const useVotesStore = create<VotesState>((set) => ({
  votes: {},
  checked: {},
  merge: (ids, found) =>
    set((state) => ({
      votes: { ...state.votes, ...found },
      checked: { ...state.checked, ...Object.fromEntries(ids.map((id) => [id, true as const])) },
    })),
  setVote: (id, value) =>
    set((state) => {
      const votes = { ...state.votes };
      if (value === 0) delete votes[id];
      else votes[id] = value;
      return { votes, checked: { ...state.checked, [id]: true } };
    }),
  reset: () => set({ votes: {}, checked: {} }),
}));
