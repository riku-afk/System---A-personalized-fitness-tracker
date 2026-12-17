import { subscribeToProfile } from '@/features/auth/api';
import type { UserProfile } from '@/features/auth/types';
import { newPet } from '@/features/pet/pet';
import { buildReward } from '@/features/gamification/award';
import { subscribeToPlan, savePlanDay, deletePlanDay } from '@/features/plan/api';
import { buildSessionContent, type Session } from '@/features/sessions/logic';
import { deleteSession, saveSession, subscribeToSessions } from '@/features/sessions/api';
import { updateProfile, updateSettings, deleteAccountData } from '@/features/settings/api';
import { finishedWorkout } from '@/features/sync/testUtils';
import { applyWeekToPlan, fetchLatestBackup, restoreLatestBackup } from '@/features/splits/api';
import { emptyWeekPlan, type WeekPlan } from '@/features/plan/anatomy';
import type { PlanDay } from '@/lib/schemas';
import { useOutboxStore } from '@/features/sync/outbox';
import { syncPendingWorkouts } from '@/features/sync/syncWorkouts';
import { useAuthStore } from '@/store/auth';
import { useAvatarStore } from '@/store/avatar';
import { GUEST_STORAGE_KEY, useGuestStore, type GuestProfile } from '@/store/guest';

import { GUEST_UID, isGuestUid } from './guestUser';
import { createGuestProfile, toUserProfile } from './localApi';

// Everything here must work with no Firebase at all: any call into it would fail loudly.
jest.mock('@/lib/firebase', () => ({ auth: {}, db: {} }));
jest.mock('@/lib/env', () => ({ googleClientIds: { web: '', android: '', ios: '' } }));
jest.mock('@react-native-google-signin/google-signin', () => ({ GoogleSignin: {} }));
jest.mock('@firebase/auth', () => ({ GoogleAuthProvider: {}, EmailAuthProvider: {} }));
jest.mock('firebase/firestore', () => ({
  Timestamp: class {},
  collection: jest.fn(() => {
    throw new Error('Firestore must not be used for the guest');
  }),
  doc: jest.fn(() => {
    throw new Error('Firestore must not be used for the guest');
  }),
  onSnapshot: jest.fn(() => {
    throw new Error('Firestore must not be used for the guest');
  }),
  writeBatch: jest.fn(() => {
    throw new Error('Firestore must not be used for the guest');
  }),
  setDoc: jest.fn(),
  deleteDoc: jest.fn(),
  getDoc: jest.fn(),
  getDocs: jest.fn(),
  limit: jest.fn(),
  orderBy: jest.fn(),
  query: jest.fn(),
  where: jest.fn(),
  runTransaction: jest.fn(),
  updateDoc: jest.fn(),
  serverTimestamp: jest.fn(),
}));

const push: PlanDay = {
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
const pull: PlanDay = { ...push, title: 'Pull' };

function setUp() {
  useGuestStore.getState().erase();
  useAvatarStore.setState({ byUid: {}, pending: null });
  createGuestProfile({ username: 'Pip_Runner', sex: 'male', birthday: new Date('1995-04-02') });
}

/** Finishes a workout the way the sync pass does, against the guest account. */
async function finish(startedAt: number): Promise<Session> {
  const active = finishedWorkout(GUEST_UID, startedAt);
  const content = buildSessionContent(active);
  if (!content) throw new Error('empty workout');
  const profile = useGuestStore.getState().profile;
  if (!profile) throw new Error('no profile');
  const reward = buildReward({
    active,
    content,
    profile: {
      xp: profile.xp,
      coins: profile.coins,
      lastRewardDay: profile.lastRewardDay,
      streak: profile.streak,
      totals: profile.totals,
      achievements: profile.achievements,
    },
    plan: useGuestStore.getState().plan,
    sessions: useGuestStore.getState().sessions,
    now: startedAt + 45 * 60_000,
  });
  return saveSession(GUEST_UID, active, reward, startedAt + 45 * 60_000);
}

beforeEach(setUp);

describe('guest profile', () => {
  it('is created locally with no XP and a normalized username', () => {
    const profile = toUserProfile(useGuestStore.getState().profile!);
    expect(profile).toMatchObject({
      uid: GUEST_UID,
      username: 'pip_runner',
      xp: 0,
      level: 1,
      profileComplete: true,
    });
    expect(profile.birthday).toEqual(new Date('1995-04-02'));
    expect(useGuestStore.getState().active).toBe(true);
  });

  it('streams the profile, and null before one exists', () => {
    useGuestStore.getState().erase();
    const seen: (string | null)[] = [];
    const stop = subscribeToProfile(GUEST_UID, (p) => seen.push(p?.username ?? null), jest.fn());
    createGuestProfile({ username: 'later', sex: 'female', birthday: new Date('2000-01-01') });
    stop();
    expect(seen).toEqual([null, 'later']);
  });

  it('edits the profile and settings without a username claim', async () => {
    const renamed = await updateProfile({ uid: GUEST_UID, email: '' }, 'pip_runner', {
      username: 'new_name',
      sex: 'female',
      birthday: new Date('1990-05-05'),
    });
    await updateSettings(GUEST_UID, { theme: 'dark', notifications: true });
    expect(renamed).toBe(true);
    const profile = toUserProfile(useGuestStore.getState().profile!);
    expect(profile.username).toBe('new_name');
    expect(profile.sex).toBe('female');
    expect(profile.settings).toEqual({
      theme: 'dark',
      notifications: true,
      reminderTime: '18:00',
      restSeconds: 90,
    });
  });
});

describe('guest plan', () => {
  it('saves, streams and deletes plan days locally', async () => {
    const seen: WeekPlan[] = [];
    const stop = subscribeToPlan(GUEST_UID, (p) => seen.push(p), jest.fn());
    await savePlanDay(GUEST_UID, 'mon', push);
    expect(seen.at(-1)?.mon?.title).toBe('Push');
    await deletePlanDay(GUEST_UID, 'mon');
    expect(seen.at(-1)?.mon).toBeNull();
    stop();
  });

  it('rejects an invalid day like the cloud does', async () => {
    await expect(savePlanDay(GUEST_UID, 'mon', { ...push, title: '' })).rejects.toThrow();
    expect(useGuestStore.getState().plan.mon).toBeNull();
  });

  it('backs up the old plan when a split is applied, and restores it', async () => {
    await savePlanDay(GUEST_UID, 'mon', push);
    const week: WeekPlan = { ...emptyWeekPlan(), tue: pull };
    await applyWeekToPlan(GUEST_UID, week, useGuestStore.getState().plan, 'PPL (preset)');

    expect(useGuestStore.getState().plan.mon).toBeNull();
    expect(useGuestStore.getState().plan.tue?.title).toBe('Pull');
    expect((await fetchLatestBackup(GUEST_UID))?.source).toBe('PPL (preset)');

    const restored = await restoreLatestBackup(GUEST_UID);
    expect(restored.source).toBe('PPL (preset)');
    expect(useGuestStore.getState().plan.mon?.title).toBe('Push');
    expect(await fetchLatestBackup(GUEST_UID)).toBeNull();
    await expect(restoreLatestBackup(GUEST_UID)).rejects.toMatchObject({ code: 'no-backup' });
  });

  it('keeps no backup of an empty plan', async () => {
    await applyWeekToPlan(GUEST_UID, { ...emptyWeekPlan(), mon: push }, emptyWeekPlan(), 'first');
    expect(await fetchLatestBackup(GUEST_UID)).toBeNull();
    expect(useGuestStore.getState().plan.mon?.title).toBe('Push');
  });
});

describe('guest workouts', () => {
  it('saves a workout and applies its reward to the guest profile', async () => {
    const seen: Session[][] = [];
    const stop = subscribeToSessions(GUEST_UID, (s) => seen.push(s), jest.fn());
    const saved = await finish(1_000_000);
    stop();

    expect(seen.at(-1)?.map((s) => s.id)).toEqual([saved.id]);
    const profile = useGuestStore.getState().profile!;
    expect(profile.xp).toBe(saved.xpEarned);
    expect(profile.xp).toBeGreaterThan(0);
    expect(profile.totals.workouts).toBe(1);
  });

  it('never counts the same workout twice', async () => {
    const active = finishedWorkout(GUEST_UID, 2_000_000);
    const content = buildSessionContent(active)!;
    const reward = buildReward({
      active,
      content,
      profile: {
        xp: 0,
        coins: 0,
        lastRewardDay: 0,
        streak: useGuestStore.getState().profile!.streak,
        totals: useGuestStore.getState().profile!.totals,
        achievements: {},
      },
      plan: emptyWeekPlan(),
      sessions: [],
      now: 2_100_000,
    });
    await saveSession(GUEST_UID, active, reward, 2_100_000);
    const xp = useGuestStore.getState().profile!.xp;
    await saveSession(GUEST_UID, active, reward, 2_100_000);
    expect(useGuestStore.getState().profile!.xp).toBe(xp);
    expect(useGuestStore.getState().sessions).toHaveLength(1);
  });

  it('lists the newest workout first and deletes one', async () => {
    const older = await finish(1_000_000);
    const newer = await finish(90_000_000);
    expect(useGuestStore.getState().sessions.map((s) => s.id)).toEqual([newer.id, older.id]);
    await deleteSession(GUEST_UID, newer.id);
    expect(useGuestStore.getState().sessions.map((s) => s.id)).toEqual([older.id]);
  });

  it('refuses a workout with nothing logged', async () => {
    const empty = finishedWorkout(GUEST_UID, 5);
    const blank = {
      ...empty,
      exercises: empty.exercises.map((e) => ({
        ...e,
        sets: e.sets.map((s) => ({ ...s, done: false })),
      })),
    };
    await expect(saveSession(GUEST_UID, blank as typeof empty)).rejects.toMatchObject({
      code: 'nothing-logged',
    });
  });
});

describe('erasing guest data', () => {
  it('removes the account, history and picture from the phone', async () => {
    await savePlanDay(GUEST_UID, 'mon', push);
    await finish(1_000_000);
    useAvatarStore.getState().setAvatar(GUEST_UID, 'laurel');

    await deleteAccountData(GUEST_UID, { deleteSplits: false });

    const state = useGuestStore.getState();
    expect(state.active).toBe(false);
    expect(state.profile).toBeNull();
    expect(state.sessions).toEqual([]);
    expect(state.plan.mon).toBeNull();
    expect(useAvatarStore.getState().byUid[GUEST_UID]).toBeUndefined();
  });
});

describe('persistence', () => {
  it('is written to device storage and read back after a restart, with no expiry', async () => {
    const AsyncStorage = jest.requireMock('@react-native-async-storage/async-storage');
    await savePlanDay(GUEST_UID, 'wed', push);
    await finish(1_000_000);

    const raw = await AsyncStorage.getItem(GUEST_STORAGE_KEY);
    expect(raw).not.toBeNull();
    expect(raw).not.toMatch(/expires|ttl/i);

    // Forget memory, then load what is on disk: the "app was closed and reopened" case.
    useGuestStore.setState({ active: false, profile: null, plan: emptyWeekPlan(), sessions: [] });
    await AsyncStorage.setItem(GUEST_STORAGE_KEY, raw);
    await useGuestStore.persist.rehydrate();

    const state = useGuestStore.getState();
    expect(state.active).toBe(true);
    expect(state.profile?.username).toBe('pip_runner');
    expect(state.plan.wed?.title).toBe('Push');
    expect(state.sessions).toHaveLength(1);
  });

  it('fills in coins, Pip and claims for an account saved before they existed', async () => {
    const AsyncStorage = jest.requireMock('@react-native-async-storage/async-storage');
    const { coins: _c, lastRewardDay: _l, pet: _p, ...old } = useGuestStore.getState().profile!;
    await AsyncStorage.setItem(
      GUEST_STORAGE_KEY,
      JSON.stringify({ state: { active: true, profile: old, sessions: [] }, version: 0 }),
    );
    await useGuestStore.persist.rehydrate();

    const state = useGuestStore.getState();
    expect(state.profile).toMatchObject({ coins: 0, lastRewardDay: 0, pet: null });
    expect(state.claims).toEqual({});
  });

  it('only the guest uid is local', () => {
    expect(isGuestUid(GUEST_UID)).toBe(true);
    expect(isGuestUid('abc123')).toBe(false);
    expect(isGuestUid(undefined)).toBe(false);
  });
});

describe('finishing a workout as a guest', () => {
  it('goes through the usual outbox pass and lands in the guest history with its XP', async () => {
    const active = finishedWorkout(GUEST_UID, 5_000_000);
    useOutboxStore.setState({ jobs: [] });
    useOutboxStore.getState().enqueue({
      id: active.id,
      uid: GUEST_UID,
      session: active,
      finishedAt: 5_000_000 + 40 * 60_000,
    });
    useAuthStore.setState({
      user: { uid: GUEST_UID } as never,
      profile: toUserProfile(useGuestStore.getState().profile!),
    });

    const { synced, remaining } = await syncPendingWorkouts(GUEST_UID, { force: true });

    expect(synced).toHaveLength(1);
    expect(remaining).toBe(0);
    expect(useGuestStore.getState().sessions.map((s) => s.id)).toEqual([active.id]);
    expect(useGuestStore.getState().profile?.xp).toBe(synced[0].reward.breakdown.total);
    expect(useAuthStore.getState().profile?.xp).toBe(synced[0].reward.breakdown.total);
    expect(useOutboxStore.getState().jobs).toEqual([]);
  });
});

describe('moving Pip and coins into an account', () => {
  const { petImport } = jest.requireActual<typeof import('./api')>('./api');
  const pet = { ...newPet('Mochi', 1), guideSeen: true };
  const guest = (over: Partial<GuestProfile> = {}): GuestProfile => ({
    ...useGuestStore.getState().profile!,
    coins: 120,
    lastRewardDay: 20261216,
    pet,
    ...over,
  });
  const cloud = (over: Partial<UserProfile> = {}): UserProfile => ({
    ...toUserProfile(useGuestStore.getState().profile!),
    coins: 30,
    lastRewardDay: 20261201,
    pet: null,
    ...over,
  });

  it('gives a new or replaced account the phone Pip, coins and reward day', () => {
    expect(petImport(cloud(), guest(), 'replace')).toMatchObject({
      coins: 120,
      lastRewardDay: 20261216,
      pet,
    });
  });

  it('keeps the account Pip when merging, and adds the coins', () => {
    const own = newPet('Biscuit', 2);
    const fields = petImport(cloud({ pet: own }), guest(), 'merge');
    expect(fields).toMatchObject({ coins: 150, lastRewardDay: 20261216, pet: own });
  });

  it('hands the account the phone Pip when it has none', () => {
    expect(petImport(cloud(), guest(), 'merge')).toMatchObject({ coins: 150, pet });
  });

  it('never moves the reward day back', () => {
    const fields = petImport(cloud({ lastRewardDay: 20261230 }), guest(), 'merge');
    expect(fields?.lastRewardDay).toBe(20261230);
  });

  it('marks the write so the rules allow it once', () => {
    expect(petImport(cloud(), guest(), 'replace')).toHaveProperty('coinsImportedAt');
  });

  it('writes nothing when there is nothing to bring', () => {
    expect(
      petImport(cloud(), guest({ coins: 0, pet: null, lastRewardDay: 20261201 }), 'merge'),
    ).toBeNull();
  });
});
