import { create } from 'zustand';

import { cloneDay, type Split } from '@/features/splits/logic';
import type { DayKey } from '@/lib/dates';
import type { PlanDay, SplitDays, SplitVisibility } from '@/lib/schemas';

/** The split being created or edited. Lives outside the screens so the day editor can change it. */
interface SplitDraftState {
  /** Id of the split being edited, or null for a new one. */
  editingId: string | null;
  name: string;
  description: string;
  visibility: SplitVisibility;
  days: SplitDays;
  /** Start editing `split`, or a blank draft (optionally seeded with days). */
  load: (split: Split | null, seedDays?: SplitDays) => void;
  patch: (fields: Partial<Pick<SplitDraftState, 'name' | 'description' | 'visibility'>>) => void;
  setDay: (key: DayKey, day: PlanDay | null) => void;
  setDays: (days: SplitDays) => void;
  reset: () => void;
}

const blank = {
  editingId: null,
  name: '',
  description: '',
  visibility: 'public' as SplitVisibility,
  days: {} as SplitDays,
};

export const useSplitDraft = create<SplitDraftState>((set) => ({
  ...blank,
  load: (split, seedDays) =>
    set(
      split
        ? {
            editingId: split.id,
            name: split.name,
            description: split.description,
            visibility: split.visibility,
            days: Object.fromEntries(
              Object.entries(split.days).map(([key, day]) => [key, cloneDay(day)]),
            ) as SplitDays,
          }
        : { ...blank, days: seedDays ?? {} },
    ),
  patch: (fields) => set(fields),
  setDay: (key, day) =>
    set((state) => {
      const days = { ...state.days };
      if (day) days[key] = day;
      else delete days[key];
      return { days };
    }),
  setDays: (days) => set({ days }),
  reset: () => set({ ...blank }),
}));
