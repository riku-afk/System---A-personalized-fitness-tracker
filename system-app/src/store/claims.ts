import { create } from 'zustand';

interface ClaimsState {
  /** Quest rewards already collected: claim id -> coins. */
  claimed: Record<string, number>;
  /** The first snapshot has arrived. */
  loaded: boolean;
  setClaimed: (claimed: Record<string, number>) => void;
  reset: () => void;
}

export const useClaimsStore = create<ClaimsState>((set) => ({
  claimed: {},
  loaded: false,
  setClaimed: (claimed) => set({ claimed, loaded: true }),
  reset: () => set({ claimed: {}, loaded: false }),
}));
