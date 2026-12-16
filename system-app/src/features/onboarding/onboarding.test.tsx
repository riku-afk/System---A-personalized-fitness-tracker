import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import OnboardingScreen from '@/app/onboarding';
import { applyWeekToPlan } from '@/features/splits/api';
import { PRESETS, presetDays, tunedPresetDays } from '@/features/splits/presets';
import { DAY_KEYS } from '@/lib/dates';
import { planDaySchema } from '@/lib/schemas';
import { showError } from '@/lib/toast';
import { useAuthStore } from '@/store/auth';
import { ONBOARDING_STORAGE_KEY, useOnboardingStore } from '@/store/onboarding';

import {
  daysForLevel,
  EXPERIENCE_LEVELS,
  isRecommended,
  parseExperienceLevel,
  recommendedPresets,
  RECOMMENDED_PRESETS,
  TUNING,
  type ExperienceLevel,
} from './experience';

jest.mock('@/lib/firebase', () => ({ auth: {}, db: {} }));
jest.mock('@/lib/toast', () => ({ showSuccess: jest.fn(), showError: jest.fn() }));
jest.mock('@/features/splits/api', () => ({ applyWeekToPlan: jest.fn() }));

const mockApply = jest.mocked(applyWeekToPlan);

type BeginnerLevel = keyof typeof TUNING;
const BEGINNER_LEVELS = Object.keys(TUNING) as BeginnerLevel[];

describe.each(BEGINNER_LEVELS)('the %s version of a split', (level) => {
  const tuning = TUNING[level];

  describe.each(PRESETS)('$name', (preset) => {
    const days = tunedPresetDays(preset, tuning);
    const trained = DAY_KEYS.flatMap((key) => (days[key] ? [days[key]] : []));

    it('keeps the same training days and passes the schema', () => {
      expect(Object.keys(days).sort()).toEqual(Object.keys(preset.days).sort());
      for (const day of trained) expect(planDaySchema.safeParse(day).success).toBe(true);
    });

    it('stays inside its volume and rep limits', () => {
      for (const day of trained) {
        expect(day.exercises.length).toBeLessThanOrEqual(tuning.maxExercises);
        for (const exercise of day.exercises) {
          expect(exercise.sets).toBeLessThanOrEqual(tuning.maxSets);
          expect(exercise.reps).toBeGreaterThanOrEqual(tuning.minReps);
          expect(exercise.reps).toBeLessThanOrEqual(tuning.maxReps);
        }
      }
    });

    it('gives every weighted exercise a starting weight and bodyweight work none', () => {
      for (const day of trained) {
        for (const exercise of day.exercises) {
          const weight = exercise.targetWeight;
          if (weight !== undefined) expect(weight).toBeGreaterThan(0);
        }
      }
      expect(trained.some((d) => d.exercises.some((e) => e.targetWeight !== undefined))).toBe(true);
    });
  });
});

describe('the three beginner steps', () => {
  const phul = PRESETS.find((p) => p.id === 'preset-phul');
  if (!phul) throw new Error('missing preset');
  const firstLift = (level: BeginnerLevel) =>
    tunedPresetDays(phul, TUNING[level]).mon?.exercises[0];

  it('step up in volume, rep range and weight', () => {
    expect(firstLift('beginner-1')).toMatchObject({ sets: 2, reps: 10, targetWeight: 20 });
    expect(firstLift('beginner-2')).toMatchObject({ sets: 3, reps: 8, targetWeight: 20 });
    expect(firstLift('beginner-3')).toMatchObject({ sets: 4, reps: 6, targetWeight: 40 });
  });

  it('use more exercises and heavier weights the further along they are', () => {
    const [one, two, three] = BEGINNER_LEVELS.map((l) => TUNING[l]);
    expect(one.maxExercises).toBeLessThan(two.maxExercises);
    expect(two.maxExercises).toBeLessThan(three.maxExercises);
    expect(one.maxSets).toBeLessThan(two.maxSets);
    expect(two.maxSets).toBeLessThan(three.maxSets);
    expect(one.weightKg.dumbbell ?? 0).toBeLessThan(two.weightKg.dumbbell ?? 0);
    expect(two.weightKg.dumbbell ?? 0).toBeLessThan(three.weightKg.dumbbell ?? 0);
  });

  it('all stay below the normal split, which is untouched', () => {
    const normal = presetDays(phul).mon?.exercises[0];
    expect(normal).toMatchObject({ sets: 4, reps: 5 });
    expect(normal?.targetWeight).toBeUndefined();
    expect(firstLift('beginner-3')?.reps).toBeGreaterThan(normal?.reps ?? 99);
  });
});

describe('what fits each level', () => {
  it('has four levels', () => {
    expect(EXPERIENCE_LEVELS).toEqual(['beginner-1', 'beginner-2', 'beginner-3', 'experienced']);
  });

  it('recommends only splits that exist, and some for every level', () => {
    for (const level of EXPERIENCE_LEVELS) {
      expect(recommendedPresets(level).length).toBeGreaterThan(0);
      expect(recommendedPresets(level)).toHaveLength(RECOMMENDED_PRESETS[level].length);
    }
  });

  it('puts the newest on the simplest split and a few months in on the upper / lower', () => {
    expect(recommendedPresets('beginner-1').map((p) => p.id)).toEqual(['preset-full-body']);
    expect(recommendedPresets('beginner-3')[0].id).toBe('preset-upper-lower');
    expect(isRecommended('experienced', 'preset-ppl')).toBe(true);
    expect(isRecommended('experienced', 'preset-full-body')).toBe(false);
    expect(isRecommended(undefined, 'preset-ppl')).toBe(false);
  });

  it('gives experienced lifters the split as it is', () => {
    const ppl = PRESETS[0];
    const days = daysForLevel(ppl, 'experienced');
    expect(days.mon?.exercises).toHaveLength(presetDays(ppl).mon?.exercises.length ?? -1);
    expect(days.mon?.exercises[0].targetWeight).toBeUndefined();
  });

  it('reads the single "beginner" an earlier version stored as Beginner 2', () => {
    expect(parseExperienceLevel('beginner')).toBe('beginner-2');
    expect(parseExperienceLevel('beginner-3')).toBe('beginner-3');
    expect(parseExperienceLevel('wizard')).toBeUndefined();
  });
});

describe('onboarding store', () => {
  beforeEach(() => useOnboardingStore.setState({ awaiting: false, levelByUid: {} }));

  it('stays open until finished, and remembers each account answer', () => {
    useOnboardingStore.getState().begin();
    expect(useOnboardingStore.getState().awaiting).toBe(true);
    useOnboardingStore.getState().setLevel('a', 'beginner-3');
    useOnboardingStore.getState().finish();
    expect(useOnboardingStore.getState()).toMatchObject({
      awaiting: false,
      levelByUid: { a: 'beginner-3' },
    });
  });

  it('hands the guest answer to the account unless it already has one', () => {
    const store = useOnboardingStore.getState();
    store.setLevel('guest-local', 'experienced');
    store.moveLevel('guest-local', 'real');
    expect(useOnboardingStore.getState().levelByUid).toEqual({ real: 'experienced' });

    store.setLevel('g2', 'beginner-1');
    store.moveLevel('g2', 'real');
    expect(useOnboardingStore.getState().levelByUid).toEqual({ real: 'experienced' });
  });

  it('upgrades an answer saved before there were three beginner levels', async () => {
    await AsyncStorage.setItem(
      ONBOARDING_STORAGE_KEY,
      JSON.stringify({
        state: {
          awaiting: false,
          levelByUid: { old: 'beginner', gone: 'wizard', pro: 'experienced' },
        },
        version: 0,
      }),
    );
    await useOnboardingStore.persist.rehydrate();
    expect(useOnboardingStore.getState().levelByUid).toEqual({
      old: 'beginner-2',
      pro: 'experienced',
    });
  });
});

describe('OnboardingScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockApply.mockResolvedValue(undefined);
    useOnboardingStore.setState({ awaiting: true, levelByUid: {} });
    useAuthStore.setState({
      user: { uid: 'u1' } as never,
      profile: { username: 'pip_runner' } as never,
    });
  });

  it('shows who the user is and asks what best describes them', async () => {
    await render(<OnboardingScreen />);
    expect(screen.getByText('pip_runner')).toBeOnTheScreen();
    expect(screen.getByText('What best describes you?')).toBeOnTheScreen();
    for (const label of ['Beginner 1', 'Beginner 2', 'Beginner 3', 'Experienced']) {
      expect(screen.getByRole('radio', { name: new RegExp(`^${label}\\.`) })).toBeOnTheScreen();
    }
    expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled();
  });

  it.each([
    ['Beginner 1', 'beginner-1', 'Full Body 3x'],
    ['Beginner 2', 'beginner-2', 'Full Body 3x'],
    ['Beginner 3', 'beginner-3', 'Upper / Lower'],
    ['Experienced', 'experienced', 'Push / Pull / Legs'],
  ] as [string, ExperienceLevel, string][])(
    '%s picks a starting split and gets it as their plan',
    async (label, level, firstSplit) => {
      await render(<OnboardingScreen />);
      await fireEvent.press(screen.getByRole('radio', { name: new RegExp(`^${label}\\.`) }));
      await fireEvent.press(screen.getByRole('button', { name: 'Continue' }));

      expect(screen.getByText('Pick a starting split')).toBeOnTheScreen();
      expect(screen.getByText(firstSplit)).toBeOnTheScreen();
      await fireEvent.press(screen.getAllByRole('button', { name: 'Start with this' })[0]);

      await waitFor(() => expect(mockApply).toHaveBeenCalledTimes(1));
      const [uid, week, , source] = mockApply.mock.calls[0];
      expect(uid).toBe('u1');
      expect(source).toBe(`${firstSplit} (${level})`);
      const exercises = Object.values(week).flatMap((day) => day?.exercises ?? []);
      expect(exercises.length).toBeGreaterThan(0);
      if (level === 'experienced') {
        expect(exercises.some((e) => e.sets === 4)).toBe(true);
      } else {
        const tuning = TUNING[level];
        expect(
          exercises.every(
            (e) => e.sets <= tuning.maxSets && e.reps >= tuning.minReps && e.reps <= tuning.maxReps,
          ),
        ).toBe(true);
      }
      await waitFor(() => expect(useOnboardingStore.getState().awaiting).toBe(false));
      expect(useOnboardingStore.getState().levelByUid).toEqual({ u1: level });
    },
  );

  it('can be skipped, still remembering the level that was picked', async () => {
    await render(<OnboardingScreen />);
    await fireEvent.press(screen.getByRole('radio', { name: /^Beginner 3\./ }));
    await fireEvent.press(screen.getByRole('button', { name: 'Skip for now' }));
    expect(mockApply).not.toHaveBeenCalled();
    expect(useOnboardingStore.getState()).toMatchObject({
      awaiting: false,
      levelByUid: { u1: 'beginner-3' },
    });
  });

  it('can be skipped before choosing anything', async () => {
    await render(<OnboardingScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Skip for now' }));
    expect(useOnboardingStore.getState().awaiting).toBe(false);
    expect(useOnboardingStore.getState().levelByUid).toEqual({});
  });

  it('stays on the screen with the choice intact when saving the plan fails', async () => {
    mockApply.mockRejectedValue({ code: 'unavailable' });
    await render(<OnboardingScreen />);
    await fireEvent.press(screen.getByRole('radio', { name: /^Beginner 2\./ }));
    await fireEvent.press(screen.getByRole('button', { name: 'Continue' }));
    await fireEvent.press(screen.getAllByRole('button', { name: 'Start with this' })[0]);
    await waitFor(() => expect(showError).toHaveBeenCalled());
    expect(useOnboardingStore.getState().awaiting).toBe(true);
    expect(screen.getByText('Pick a starting split')).toBeOnTheScreen();
  });

  it('goes back from the splits to the choice', async () => {
    await render(<OnboardingScreen />);
    await fireEvent.press(screen.getByRole('radio', { name: /^Experienced\./ }));
    await fireEvent.press(screen.getByRole('button', { name: 'Continue' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Back' }));
    expect(screen.getByText('What best describes you?')).toBeOnTheScreen();
  });
});
