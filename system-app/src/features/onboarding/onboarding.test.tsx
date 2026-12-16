import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import OnboardingScreen from '@/app/onboarding';
import { applyWeekToPlan } from '@/features/splits/api';
import { PRESETS, beginnerPresetDays, presetDays } from '@/features/splits/presets';
import { DAY_KEYS } from '@/lib/dates';
import { planDaySchema } from '@/lib/schemas';
import { showError } from '@/lib/toast';
import { useAuthStore } from '@/store/auth';
import { useOnboardingStore } from '@/store/onboarding';

import {
  daysForLevel,
  isRecommended,
  recommendedPresets,
  RECOMMENDED_PRESETS,
  type ExperienceLevel,
} from './experience';

jest.mock('@/lib/firebase', () => ({ auth: {}, db: {} }));
jest.mock('@/lib/toast', () => ({ showSuccess: jest.fn(), showError: jest.fn() }));
jest.mock('@/features/splits/api', () => ({ applyWeekToPlan: jest.fn() }));

const mockApply = jest.mocked(applyWeekToPlan);

describe('the beginner version of a split', () => {
  describe.each(PRESETS)('$name', (preset) => {
    const days = beginnerPresetDays(preset);
    const trained = DAY_KEYS.flatMap((key) => (days[key] ? [days[key]] : []));

    it('keeps the same training days and passes the schema', () => {
      expect(Object.keys(days).sort()).toEqual(Object.keys(preset.days).sort());
      for (const day of trained) expect(planDaySchema.safeParse(day).success).toBe(true);
    });

    it('is low volume: at most five exercises of at most three sets', () => {
      for (const day of trained) {
        expect(day.exercises.length).toBeLessThanOrEqual(5);
        for (const exercise of day.exercises) expect(exercise.sets).toBeLessThanOrEqual(3);
      }
    });

    it('uses standard reps, 8 to 12', () => {
      for (const day of trained) {
        for (const exercise of day.exercises) {
          expect(exercise.reps).toBeGreaterThanOrEqual(8);
          expect(exercise.reps).toBeLessThanOrEqual(12);
        }
      }
    });

    it('starts light: nothing over an empty bar, bodyweight work has no weight', () => {
      for (const day of trained) {
        for (const exercise of day.exercises) {
          expect(exercise.targetWeight ?? 0).toBeLessThanOrEqual(20);
        }
      }
    });
  });

  it('turns heavy fives into eights and burnout fifteens into twelves', () => {
    const phul = PRESETS.find((p) => p.id === 'preset-phul');
    if (!phul) throw new Error('missing preset');
    const power = beginnerPresetDays(phul).mon?.exercises ?? [];
    expect(power[0]).toMatchObject({
      name: 'Barbell Bench Press',
      sets: 3,
      reps: 8,
      targetWeight: 20,
    });
    const normal = presetDays(phul).mon?.exercises ?? [];
    expect(normal[0]).toMatchObject({ sets: 4, reps: 5 });
    expect(normal[0].targetWeight).toBeUndefined();
  });
});

describe('what fits each level', () => {
  it('recommends only splits that exist', () => {
    for (const level of ['beginner', 'experienced'] as const) {
      expect(recommendedPresets(level)).toHaveLength(RECOMMENDED_PRESETS[level].length);
    }
  });

  it('puts beginners on the gentler splits and experienced lifters on the bigger ones', () => {
    expect(recommendedPresets('beginner').map((p) => p.id)).toEqual([
      'preset-full-body',
      'preset-upper-lower',
    ]);
    expect(isRecommended('experienced', 'preset-ppl')).toBe(true);
    expect(isRecommended('experienced', 'preset-full-body')).toBe(false);
    expect(isRecommended(undefined, 'preset-ppl')).toBe(false);
  });

  it('gives experienced lifters the split as it is', () => {
    const ppl = PRESETS[0];
    const days = daysForLevel(ppl, 'experienced');
    expect(days.mon?.exercises).toHaveLength(presetDays(ppl).mon?.exercises.length ?? -1);
  });
});

describe('onboarding store', () => {
  beforeEach(() => useOnboardingStore.setState({ awaiting: false, levelByUid: {} }));

  it('stays open until finished, and remembers each account answer', () => {
    useOnboardingStore.getState().begin();
    expect(useOnboardingStore.getState().awaiting).toBe(true);
    useOnboardingStore.getState().setLevel('a', 'beginner');
    useOnboardingStore.getState().finish();
    expect(useOnboardingStore.getState()).toMatchObject({
      awaiting: false,
      levelByUid: { a: 'beginner' },
    });
  });

  it('hands the guest answer to the account unless it already has one', () => {
    const store = useOnboardingStore.getState();
    store.setLevel('guest-local', 'experienced');
    store.moveLevel('guest-local', 'real');
    expect(useOnboardingStore.getState().levelByUid).toEqual({ real: 'experienced' });

    store.setLevel('g2', 'beginner');
    store.moveLevel('g2', 'real');
    expect(useOnboardingStore.getState().levelByUid).toEqual({ real: 'experienced' });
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
    expect(screen.getByRole('radio', { name: /^Beginner\./ })).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: /^Experienced\./ })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled();
  });

  it.each([
    ['Beginner', 'beginner', 'Full Body 3x'],
    ['Experienced', 'experienced', 'Push / Pull / Legs'],
  ] as [string, ExperienceLevel, string][])(
    'a %s picks a starting split and gets it as their plan',
    async (title, level, firstSplit) => {
      await render(<OnboardingScreen />);
      await fireEvent.press(screen.getByRole('radio', { name: new RegExp(`^${title}\\.`) }));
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
      if (level === 'beginner') {
        expect(exercises.every((e) => e.sets <= 3 && e.reps >= 8 && e.reps <= 12)).toBe(true);
      } else {
        expect(exercises.some((e) => e.sets === 4)).toBe(true);
      }
      await waitFor(() => expect(useOnboardingStore.getState().awaiting).toBe(false));
      expect(useOnboardingStore.getState().levelByUid).toEqual({ u1: level });
    },
  );

  it('can be skipped, still remembering the level that was picked', async () => {
    await render(<OnboardingScreen />);
    await fireEvent.press(screen.getByRole('radio', { name: /^Beginner\./ }));
    await fireEvent.press(screen.getByRole('button', { name: 'Skip for now' }));
    expect(mockApply).not.toHaveBeenCalled();
    expect(useOnboardingStore.getState()).toMatchObject({
      awaiting: false,
      levelByUid: { u1: 'beginner' },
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
    await fireEvent.press(screen.getByRole('radio', { name: /^Beginner\./ }));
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
