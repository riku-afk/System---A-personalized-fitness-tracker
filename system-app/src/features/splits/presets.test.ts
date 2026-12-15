import { EXERCISE_LIBRARY } from '@/features/plan/exerciseLibrary';
import { DAY_KEYS } from '@/lib/dates';
import { MAX_EXERCISES_PER_DAY, planDaySchema, splitDaysSchema } from '@/lib/schemas';

import { summarizeSplit } from './logic';
import { findPreset, PRESETS, presetDays } from './presets';

describe('presets', () => {
  it('ships the six splits from the plan', () => {
    expect(PRESETS.map((p) => p.name)).toEqual([
      'Push / Pull / Legs',
      'Arnold Split',
      'Upper / Lower',
      'Bro Split',
      'Full Body 3x',
      'PHUL',
    ]);
  });

  it('has unique ids that are distinct from stored split ids', () => {
    const ids = PRESETS.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.every((id) => id.startsWith('preset-'))).toBe(true);
    expect(findPreset('preset-ppl')?.name).toBe('Push / Pull / Legs');
    expect(findPreset('nope')).toBeUndefined();
  });

  describe.each(PRESETS)('$name', (preset) => {
    const days = presetDays(preset);

    it('builds days that pass the shared schema', () => {
      expect(splitDaysSchema.safeParse(days).success).toBe(true);
      for (const key of DAY_KEYS) {
        const day = days[key];
        if (day) expect(planDaySchema.safeParse(day).success).toBe(true);
      }
    });

    it('matches its advertised days per week', () => {
      expect(summarizeSplit(days).trainingDays).toBe(preset.daysPerWeek);
    });

    it('stays within the per-day exercise limit and numbers exercises in order', () => {
      for (const key of DAY_KEYS) {
        const day = days[key];
        if (!day) continue;
        expect(day.exercises.length).toBeLessThanOrEqual(MAX_EXERCISES_PER_DAY);
        expect(day.exercises.map((e) => e.order)).toEqual(day.exercises.map((_, i) => i));
      }
    });

    it('only uses exercises from the library, with their muscle tags', () => {
      const byName = new Map(EXERCISE_LIBRARY.map((e) => [e.name, e]));
      for (const day of Object.values(days)) {
        for (const exercise of day?.exercises ?? []) {
          const entry = byName.get(exercise.name);
          expect(entry).toBeDefined();
          expect(exercise.primaryMuscles).toEqual(entry?.primary);
        }
      }
    });
  });

  it('gives every call fresh exercise ids', () => {
    const preset = PRESETS[0];
    const first = presetDays(preset).mon?.exercises.map((e) => e.id) ?? [];
    const second = presetDays(preset).mon?.exercises.map((e) => e.id) ?? [];
    expect(first.length).toBeGreaterThan(0);
    expect(first.some((id) => second.includes(id))).toBe(false);
  });
});
