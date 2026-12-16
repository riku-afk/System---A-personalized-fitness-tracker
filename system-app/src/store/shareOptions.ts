import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import {
  CARD_BACKGROUNDS,
  CARD_FIELDS,
  CARD_SHAPES,
  CARD_TEMPLATES,
  DEFAULT_CARD_OPTIONS,
  type CardField,
  type CardOptions,
} from '@/features/share/cardData';

/** AsyncStorage key for the last share card choices. */
export const SHARE_OPTIONS_STORAGE_KEY = 'system.share.v1';

interface ShareOptionsState {
  options: CardOptions;
  setOption: <K extends Exclude<keyof CardOptions, 'show'>>(key: K, value: CardOptions[K]) => void;
  setField: (field: CardField, shown: boolean) => void;
}

function pick<T extends string>(allowed: readonly T[], value: unknown, fallback: T): T {
  return allowed.includes(value as T) ? (value as T) : fallback;
}

/** Keeps only values the card knows, so an old or damaged save cannot break the screen. */
export function parseCardOptions(value: unknown): CardOptions {
  const saved = (value && typeof value === 'object' ? value : {}) as Partial<
    Record<keyof CardOptions, unknown>
  >;
  const savedShow = (saved.show && typeof saved.show === 'object' ? saved.show : {}) as Record<
    string,
    unknown
  >;
  const show = { ...DEFAULT_CARD_OPTIONS.show };
  for (const field of CARD_FIELDS) {
    if (typeof savedShow[field] === 'boolean') show[field] = savedShow[field];
  }
  return {
    template: pick(CARD_TEMPLATES, saved.template, DEFAULT_CARD_OPTIONS.template),
    shape: pick(CARD_SHAPES, saved.shape, DEFAULT_CARD_OPTIONS.shape),
    // The photo is picked fresh every time, so it is never the remembered background.
    background: pick(
      CARD_BACKGROUNDS.filter((b) => b !== 'photo'),
      saved.background,
      DEFAULT_CARD_OPTIONS.background,
    ),
    sticker: saved.sticker === true,
    show,
  };
}

export const useShareOptionsStore = create<ShareOptionsState>()(
  persist(
    (set) => ({
      options: DEFAULT_CARD_OPTIONS,
      setOption: (key, value) => set((s) => ({ options: { ...s.options, [key]: value } })),
      setField: (field, shown) =>
        set((s) => ({ options: { ...s.options, show: { ...s.options.show, [field]: shown } } })),
    }),
    {
      name: SHARE_OPTIONS_STORAGE_KEY,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({ options: s.options }),
      // 2: Minimal became the default layout, so choices saved before that start from it once.
      version: 2,
      migrate: (stored, version) => {
        const options = parseCardOptions((stored as { options?: unknown } | undefined)?.options);
        return { options: version < 2 ? { ...options, template: 'minimal' as const } : options };
      },
      merge: (stored, current) => ({
        ...current,
        options: parseCardOptions((stored as { options?: unknown } | undefined)?.options),
      }),
    },
  ),
);
