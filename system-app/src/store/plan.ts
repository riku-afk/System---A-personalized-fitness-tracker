import { create } from 'zustand';

import { emptyWeekPlan, type WeekPlan } from '@/features/plan/anatomy';

interface PlanState {
  plan: WeekPlan;
  /** The first snapshot has arrived. */
  loaded: boolean;
  error: string | null;
  setPlan: (plan: WeekPlan) => void;
  setError: (error: string | null) => void;
  reset: () => void;
}

export const usePlanStore = create<PlanState>((set) => ({
  plan: emptyWeekPlan(),
  loaded: false,
  error: null,
  setPlan: (plan) => set({ plan, loaded: true, error: null }),
  setError: (error) => set({ error }),
  reset: () => set({ plan: emptyWeekPlan(), loaded: false, error: null }),
}));
