import { updateDoc, writeBatch } from 'firebase/firestore';

import type { UserProfile } from '@/features/auth/types';
import { useAuthStore } from '@/store/auth';

import { buyCosmetic, setEquipped, claimQuest, giveItem, hatchPet, updatePetMeta } from './api';
import { dailyClaim } from './coins';
import { newPet } from './pet';

interface Ref {
  path: string;
}

jest.mock('@/lib/firebase', () => ({ db: { name: 'db' } }));
jest.mock('firebase/firestore', () => ({
  collection: jest.fn((_db: unknown, ...path: string[]) => ({ path: path.join('/') })),
  doc: jest.fn((parent: unknown, ...path: string[]) => ({
    path: [(parent as Ref).path, ...path].filter((p) => p !== 'db' && p).join('/'),
  })),
  limit: jest.fn(),
  onSnapshot: jest.fn(),
  orderBy: jest.fn(),
  query: jest.fn(),
  serverTimestamp: jest.fn(() => 'SERVER_TIME'),
  updateDoc: jest.fn(),
  writeBatch: jest.fn(),
}));

const mockUpdate = jest.mocked(updateDoc);
const mockBatch = jest.mocked(writeBatch);

const NOW = new Date(2026, 11, 16, 12, 0).getTime();

const profile = (over: Partial<UserProfile> = {}): UserProfile => ({
  uid: 'u1',
  username: 'jane',
  email: 'jane@example.com',
  sex: 'female',
  birthday: new Date(1995, 5, 15),
  profileComplete: true,
  xp: 0,
  level: 1,
  streak: { current: 0, best: 0, lastWorkoutDate: null },
  totals: { workouts: 0, sets: 0, volume: 0, seconds: 0 },
  achievements: {},
  settings: { theme: 'system', notifications: false, reminderTime: '18:00', restSeconds: 90 },
  coins: 0,
  lastRewardDay: 0,
  pet: null,
  ...over,
});
const withProfile = (over: Partial<UserProfile> = {}) =>
  useAuthStore.setState({ profile: profile(over) });

beforeEach(() => {
  jest.clearAllMocks();
  mockUpdate.mockResolvedValue(undefined);
});

describe('hatchPet', () => {
  it('writes Pip and the welcome coins together', async () => {
    withProfile({ coins: 5 });
    await hatchPet('u1', ' Mochi ', NOW);
    expect(mockUpdate).toHaveBeenCalledWith(
      { path: 'users/u1' },
      { pet: newPet('Mochi', NOW), coins: 55 },
    );
  });

  it('refuses a second Pip, a bad name and a missing profile', async () => {
    withProfile({ pet: newPet('Pip', NOW) });
    await expect(hatchPet('u1', 'Other', NOW)).rejects.toMatchObject({ code: 'has-pet' });
    withProfile();
    await expect(hatchPet('u1', '', NOW)).rejects.toMatchObject({ code: 'bad-name' });
    useAuthStore.setState({ profile: null });
    await expect(hatchPet('u1', 'Pip', NOW)).rejects.toMatchObject({ code: 'no-profile' });
    expect(mockUpdate).not.toHaveBeenCalled();
  });
});

describe('giveItem', () => {
  it('writes the new Pip and the lower coin balance in one update', async () => {
    withProfile({ coins: 30, pet: { ...newPet('Pip', NOW), fullness: 40 } });
    await giveItem('u1', 'oats', NOW);
    const [ref, data] = mockUpdate.mock.calls[0] as unknown as [Ref, Record<string, unknown>];
    expect(ref.path).toBe('users/u1');
    expect(data.coins).toBe(10);
    expect(data).toMatchObject({
      'pet.fullness': 90,
      'pet.lastItem': 'oats',
      'pet.used.oats': NOW,
    });
  });

  it('writes nothing when the item cannot be used', async () => {
    withProfile({ coins: 5, pet: { ...newPet('Pip', NOW), fullness: 40 } });
    await expect(giveItem('u1', 'oats', NOW)).rejects.toMatchObject({ code: 'blocked' });
    expect(mockUpdate).not.toHaveBeenCalled();
  });
});

describe('updatePetMeta', () => {
  it('writes only the parts that changed, as dotted paths', async () => {
    withProfile({ pet: newPet('Pip', NOW) });
    await updatePetMeta('u1', { name: ' Biscuit ', hints: ['hungry'] });
    expect(mockUpdate).toHaveBeenCalledWith(
      { path: 'users/u1' },
      { 'pet.name': 'Biscuit', 'pet.hints': ['hungry'] },
    );
  });

  it('writes nothing for an empty change', async () => {
    withProfile({ pet: newPet('Pip', NOW) });
    await updatePetMeta('u1', {});
    expect(mockUpdate).not.toHaveBeenCalled();
  });
});

describe('claimQuest', () => {
  it('creates the claim and adds the coins in one batch', async () => {
    const batch = {
      set: jest.fn(),
      update: jest.fn(),
      commit: jest.fn().mockResolvedValue(undefined),
    };
    mockBatch.mockReturnValue(batch as unknown as ReturnType<typeof writeBatch>);
    withProfile({ coins: 20, pet: newPet('Pip', NOW) });

    const claim = dailyClaim('daily-workout', new Date(NOW));
    await claimQuest('u1', claim, 17);

    expect(batch.set).toHaveBeenCalledWith(
      { path: 'users/u1/claims/daily-20261216' },
      {
        kind: 'daily',
        quest: 'daily-workout',
        period: 20261216,
        amount: 17,
        createdAt: 'SERVER_TIME',
      },
    );
    expect(batch.update).toHaveBeenCalledWith(
      { path: 'users/u1' },
      { coins: 37, lastClaimId: 'daily-20261216' },
    );
    expect(batch.commit).toHaveBeenCalledTimes(1);
  });
});

it('pays once in a single profile write and equips with a free slot update', async () => {
  const pet = newPet('Pip', NOW);
  withProfile({ pet, coins: 70 });
  await buyCosmetic('u1', 'glasses');
  expect(mockUpdate).toHaveBeenCalledWith(
    { path: 'users/u1' },
    { coins: 30, 'pet.owned': ['glasses'] },
  );
  withProfile({ pet: { ...pet, owned: ['glasses'] }, coins: 30 });
  await setEquipped('u1', 'face', 'glasses');
  expect(mockUpdate).toHaveBeenLastCalledWith(
    { path: 'users/u1' },
    { 'pet.equipped.face': 'glasses' },
  );
});
