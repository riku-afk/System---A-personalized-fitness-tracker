import { create } from 'zustand';

import type { Reward } from '@/features/gamification/award';

/** The reward from the workout just finished, until the user dismisses the popup. */
interface RewardState {
  reward: Reward | null;
  show: (reward: Reward) => void;
  dismiss: () => void;
}

export const useRewardStore = create<RewardState>((set) => ({
  reward: null,
  show: (reward) => set({ reward }),
  dismiss: () => set({ reward: null }),
}));
