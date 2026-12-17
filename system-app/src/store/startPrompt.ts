import { create } from 'zustand';

import type { DayKey } from '@/lib/dates';

/** A workout that was not started because some exercises have no weight yet. */
export interface MissingWeights {
  day: DayKey;
  /** Names of the exercises with no kg set. */
  exercises: string[];
}

interface StartPromptState {
  prompt: MissingWeights | null;
  ask: (prompt: MissingWeights) => void;
  dismiss: () => void;
}

export const useStartPromptStore = create<StartPromptState>((set) => ({
  prompt: null,
  ask: (prompt) => set({ prompt }),
  dismiss: () => set({ prompt: null }),
}));
