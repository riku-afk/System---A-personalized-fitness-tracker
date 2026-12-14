import AsyncStorage from '@react-native-async-storage/async-storage';

import { createSession, toggleSetDone } from '@/features/sessions/logic';
import type { PlanDay } from '@/lib/schemas';

import { SESSION_STORAGE_KEY, selectActiveSession, useSessionStore } from './session';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const day: PlanDay = {
  title: 'Push',
  restDay: false,
  exercises: [
    {
      id: 'bench',
      name: 'Bench Press',
      sets: 2,
      reps: 8,
      primaryMuscles: ['chest'],
      secondaryMuscles: [],
      order: 0,
    },
  ],
};

beforeEach(async () => {
  await AsyncStorage.clear();
  useSessionStore.setState({ session: null });
});

describe('active session store', () => {
  it('starts, updates and clears a workout', () => {
    const session = createSession('u1', 'mon', day, 1000);
    useSessionStore.getState().start(session);
    expect(useSessionStore.getState().session?.title).toBe('Push');

    useSessionStore.getState().update((s) => toggleSetDone(s, s.exercises[0].key, 0, 2000));
    expect(useSessionStore.getState().session?.exercises[0].sets[0].done).toBe(true);

    useSessionStore.getState().clear();
    expect(useSessionStore.getState().session).toBeNull();
  });

  it('ignores an update when there is no workout', () => {
    const change = jest.fn();
    useSessionStore.getState().update(change);
    expect(change).not.toHaveBeenCalled();
    expect(useSessionStore.getState().session).toBeNull();
  });

  it('writes the workout to storage so it survives the app closing', async () => {
    useSessionStore.getState().start(createSession('u1', 'mon', day, 1000));
    await new Promise((resolve) => setTimeout(resolve, 0));

    const raw = await AsyncStorage.getItem(SESSION_STORAGE_KEY);
    expect(raw).not.toBeNull();
    expect(JSON.parse(raw as string).state.session).toMatchObject({ uid: 'u1', title: 'Push' });
  });

  it('restores a stored workout on start-up', async () => {
    const saved = createSession('u1', 'mon', day, 1000);
    await AsyncStorage.setItem(
      SESSION_STORAGE_KEY,
      JSON.stringify({ state: { session: saved }, version: 0 }),
    );

    await useSessionStore.persist.rehydrate();

    expect(useSessionStore.getState().session).toEqual(saved);
  });

  it('only exposes a workout to the user who started it', () => {
    useSessionStore.getState().start(createSession('u1', 'mon', day, 1000));
    const state = useSessionStore.getState();
    expect(selectActiveSession('u1')(state)?.title).toBe('Push');
    expect(selectActiveSession('u2')(state)).toBeNull();
    expect(selectActiveSession(undefined)(state)).toBeNull();
  });
});
