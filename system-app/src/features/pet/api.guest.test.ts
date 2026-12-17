import { buildReward } from '@/features/gamification/award';
import { createGuestProfile, toUserProfile } from '@/features/guest/localApi';
import { GUEST_UID } from '@/features/guest/guestUser';
import { saveSession } from '@/features/sessions/api';
import { buildSessionContent } from '@/features/sessions/logic';
import { finishedWorkout } from '@/features/sync/testUtils';
import { useAuthStore } from '@/store/auth';
import { useGuestStore } from '@/store/guest';

import {
  buyCosmetic,
  setEquipped,
  claimQuest,
  giveItem,
  hatchPet,
  isPetError,
  subscribeToClaims,
  updatePetMeta,
} from './api';
import { dailyClaim } from './coins';

// The guest path must never reach Firebase.
jest.mock('@/lib/firebase', () => ({ auth: {}, db: {} }));
jest.mock('firebase/firestore', () => {
  const fail = () => {
    throw new Error('Firestore must not be used for the guest');
  };
  return {
    Timestamp: class {},
    collection: jest.fn(fail),
    doc: jest.fn(fail),
    onSnapshot: jest.fn(fail),
    writeBatch: jest.fn(fail),
    updateDoc: jest.fn(fail),
    setDoc: jest.fn(fail),
    deleteDoc: jest.fn(),
    getDoc: jest.fn(),
    getDocs: jest.fn(),
    limit: jest.fn(),
    orderBy: jest.fn(),
    query: jest.fn(),
    where: jest.fn(),
    runTransaction: jest.fn(),
    serverTimestamp: jest.fn(),
  };
});

const NOW = new Date(2026, 11, 16, 12, 0).getTime();

/** The auth store mirrors the guest profile, as the app does while a guest. */
function syncAuth() {
  const stored = useGuestStore.getState().profile;
  useAuthStore.setState({ profile: stored ? toUserProfile(stored) : null });
}

beforeEach(() => {
  useGuestStore.getState().erase();
  createGuestProfile({ username: 'Pip_Runner', sex: 'male', birthday: new Date('1995-04-02') });
  syncAuth();
});

const hatch = async () => {
  await hatchPet(GUEST_UID, ' Mochi ', NOW);
  syncAuth();
};

describe('hatchPet (guest)', () => {
  it('gives Pip its trimmed name and the welcome coins', async () => {
    await hatch();
    const profile = useGuestStore.getState().profile!;
    expect(profile.pet).toMatchObject({ name: 'Mochi', fullness: 80, guideSeen: false });
    expect(profile.coins).toBe(50);
  });

  it('only hatches once, and refuses a bad name', async () => {
    await expect(hatchPet(GUEST_UID, '<b>', NOW)).rejects.toMatchObject({ code: 'bad-name' });
    await hatch();
    await expect(hatchPet(GUEST_UID, 'Again', NOW)).rejects.toMatchObject({ code: 'has-pet' });
    expect(useGuestStore.getState().profile!.coins).toBe(50);
  });
});

describe('giveItem (guest)', () => {
  it('pays for the item and fills Pip up', async () => {
    await hatch();
    useGuestStore.getState().patchProfile({
      pet: { ...useGuestStore.getState().profile!.pet!, fullness: 40, fullnessAt: NOW },
    });
    syncAuth();
    const pet = await giveItem(GUEST_UID, 'oats', NOW);
    expect(pet).toMatchObject({ fullness: 90, lastItem: 'oats' });
    const profile = useGuestStore.getState().profile!;
    expect(profile.coins).toBe(30);
    expect(profile.pet?.used.oats).toBe(NOW);
  });

  it('says why it cannot, and changes nothing', async () => {
    await hatch();
    useGuestStore.getState().patchProfile({
      pet: { ...useGuestStore.getState().profile!.pet!, fullness: 95, fullnessAt: NOW },
    });
    syncAuth();
    const error = await giveItem(GUEST_UID, 'pear', NOW).catch((e: unknown) => e);
    expect(isPetError(error)).toBe(true);
    expect(error).toMatchObject({ code: 'blocked', message: 'Pip is full' });
    expect(useGuestStore.getState().profile!.coins).toBe(50);
  });

  it('needs Pip and enough coins', async () => {
    await expect(giveItem(GUEST_UID, 'oats', NOW)).rejects.toMatchObject({ code: 'no-pet' });
    await hatch();
    useGuestStore.getState().patchProfile({ coins: 3 });
    useGuestStore.getState().patchProfile({
      pet: { ...useGuestStore.getState().profile!.pet!, fullness: 10, fullnessAt: NOW },
    });
    syncAuth();
    await expect(giveItem(GUEST_UID, 'oats', NOW)).rejects.toMatchObject({
      code: 'blocked',
      message: 'Need 17 more coins',
    });
  });
});

describe('updatePetMeta (guest)', () => {
  it('renames Pip and remembers the guide and hints', async () => {
    await hatch();
    await updatePetMeta(GUEST_UID, { name: ' Biscuit ', guideSeen: true, hints: ['hungry'] });
    expect(useGuestStore.getState().profile!.pet).toMatchObject({
      name: 'Biscuit',
      guideSeen: true,
      hints: ['hungry'],
    });
    await expect(updatePetMeta(GUEST_UID, { name: '' })).rejects.toMatchObject({
      code: 'bad-name',
    });
  });
});

describe('claimQuest (guest)', () => {
  it('collects a reward once', async () => {
    await hatch();
    const claim = dailyClaim('daily-workout', new Date(NOW));
    const seen: Record<string, number>[] = [];
    const stop = subscribeToClaims(GUEST_UID, (c) => seen.push(c), jest.fn());

    await claimQuest(GUEST_UID, claim, 17);
    syncAuth();
    await claimQuest(GUEST_UID, claim, 17);
    stop();

    expect(useGuestStore.getState().profile!.coins).toBe(67);
    expect(seen.at(-1)).toEqual({ 'daily-20261216': 17 });
  });
});

describe('a workout and the daily limit (guest)', () => {
  const finish = async (startedAt: number) => {
    const active = finishedWorkout(GUEST_UID, startedAt);
    const content = buildSessionContent(active)!;
    const profile = useGuestStore.getState().profile!;
    const finishedAt = startedAt + 45 * 60_000;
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
      now: finishedAt,
    });
    const session = await saveSession(GUEST_UID, active, reward, finishedAt);
    return { reward, session };
  };

  it('rewards the first workout of a day and saves the second with nothing', async () => {
    const first = await finish(new Date(2026, 11, 16, 8, 0).getTime());
    expect(first.reward.rewarded).toBe(true);
    const after = useGuestStore.getState().profile!;
    expect(after.xp).toBe(first.session.xpEarned);
    expect(after.lastRewardDay).toBe(20261216);

    const second = await finish(new Date(2026, 11, 16, 17, 0).getTime());
    expect(second.reward.rewarded).toBe(false);
    expect(second.session.xpEarned).toBe(0);
    const later = useGuestStore.getState().profile!;
    expect(later.xp).toBe(after.xp);
    expect(later.totals.workouts).toBe(1);
    expect(useGuestStore.getState().sessions).toHaveLength(2);

    const nextDay = await finish(new Date(2026, 11, 17, 8, 0).getTime());
    expect(nextDay.reward.rewarded).toBe(true);
    expect(useGuestStore.getState().profile!.totals.workouts).toBe(2);
  });
});

it('buys, wears and removes accessories as a guest', async () => {
  await hatch();
  await expect(buyCosmetic(GUEST_UID, 'crown')).rejects.toThrow('level 15');
  await buyCosmetic(GUEST_UID, 'glasses');
  syncAuth();
  expect(useGuestStore.getState().profile).toMatchObject({
    coins: 10,
    pet: { owned: ['glasses'], equipped: { face: null } },
  });
  await expect(buyCosmetic(GUEST_UID, 'glasses')).rejects.toThrow('Already owned');
  await expect(buyCosmetic(GUEST_UID, 'bandana')).rejects.toThrow('35 more coins');
  await expect(setEquipped(GUEST_UID, 'neck', 'glasses')).rejects.toThrow();
  await setEquipped(GUEST_UID, 'face', 'glasses');
  syncAuth();
  expect(useGuestStore.getState().profile?.pet?.equipped.face).toBe('glasses');
  await setEquipped(GUEST_UID, 'face', null);
  expect(useGuestStore.getState().profile).toMatchObject({
    coins: 10,
    pet: { equipped: { face: null } },
  });
});
