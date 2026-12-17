import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';

import { isGuestUid } from '@/features/guest/guestUser';
import {
  claimGuestQuest,
  patchGuestProfile,
  subscribeToGuestClaims,
} from '@/features/guest/localApi';
import { WELCOME_COINS, type ClaimRef } from '@/features/pet/coins';
import { COSMETICS, buyBlock, type CosmeticId, type Slot } from './cosmetics';
import { getItem, type ItemId } from '@/features/pet/items';
import { applyItem, canUseItem, newPet, validPetName, type Pet } from '@/features/pet/pet';
import { db } from '@/lib/firebase';
import { useAuthStore } from '@/store/auth';

/**
 * Pip's data lives on the user's own document (\`pet\`, \`coins\`), so one write can change both
 * and the rules can compare them. Quest rewards are collected with a \`claims\` document that
 * can be created once. Guests keep the same things on the phone.
 */

export class PetError extends Error {
  constructor(
    readonly code: 'no-profile' | 'no-pet' | 'has-pet' | 'bad-name' | 'blocked' | 'claimed',
    message?: string,
  ) {
    super(message ?? code);
    this.name = 'PetError';
  }
}

/** Checks by name, because `instanceof` does not hold for Error subclasses after compiling. */
export function isPetError(error: unknown): error is PetError {
  return (
    typeof error === 'object' && error !== null && (error as { name?: unknown }).name === 'PetError'
  );
}

const userRef = (uid: string) => doc(db, 'users', uid);
const claimsCollection = (uid: string) => collection(db, 'users', uid, 'claims');

/** How many recent claims are streamed. More than a few months of daily and weekly rewards. */
const CLAIMS_LIMIT = 200;

function liveProfile() {
  const profile = useAuthStore.getState().profile;
  if (!profile) throw new PetError('no-profile');
  return profile;
}

/** Hatches Pip with its name and a welcome gift of coins. */
export async function hatchPet(uid: string, name: string, now: number = Date.now()): Promise<void> {
  const profile = liveProfile();
  if (profile.pet) throw new PetError('has-pet');
  if (!validPetName(name)) throw new PetError('bad-name');
  const pet = newPet(name, now);
  const coins = profile.coins + WELCOME_COINS;
  if (isGuestUid(uid)) return patchGuestProfile({ pet, coins });
  await updateDoc(userRef(uid), { pet, coins });
}

/** Gives Pip an item and pays for it, in one write. Throws `blocked` when it cannot be used now. */
export async function giveItem(
  uid: string,
  itemId: ItemId,
  now: number = Date.now(),
): Promise<Pet> {
  const profile = liveProfile();
  if (!profile.pet) throw new PetError('no-pet');
  const item = getItem(itemId);
  const block = canUseItem(item, profile.pet, profile.coins, now);
  if (!block.ok) throw new PetError('blocked', block.reason);
  const pet = applyItem(profile.pet, item, now);
  const coins = profile.coins - item.price;
  if (isGuestUid(uid)) patchGuestProfile({ pet, coins });
  else
    await updateDoc(userRef(uid), {
      coins,
      'pet.lastItem': itemId,
      [`pet.used.${itemId}`]: now,
      ...(item.fullness ? { 'pet.fullness': pet.fullness, 'pet.fullnessAt': now } : {}),
      ...(item.happiness ? { 'pet.happiness': pet.happiness, 'pet.happinessAt': now } : {}),
    });
  return pet;
}

export async function buyCosmetic(uid: string, id: CosmeticId): Promise<void> {
  const { pet, level, coins } = liveProfile();
  if (!pet) throw new PetError('no-pet');
  const reason = buyBlock(id, pet.owned, level, coins);
  if (reason) throw new PetError('blocked', reason);
  const owned = [...pet.owned, id];
  const balance = coins - COSMETICS[id].price;
  if (isGuestUid(uid)) return patchGuestProfile({ pet: { ...pet, owned }, coins: balance });
  await updateDoc(userRef(uid), { 'pet.owned': owned, coins: balance });
}

export async function setEquipped(uid: string, slot: Slot, id: CosmeticId | null): Promise<void> {
  const { pet } = liveProfile();
  if (!pet) throw new PetError('no-pet');
  if (id !== null && (!pet.owned.includes(id) || COSMETICS[id].slot !== slot))
    throw new PetError('blocked', 'Choose an owned item for this slot.');
  if (isGuestUid(uid))
    return patchGuestProfile({ pet: { ...pet, equipped: { ...pet.equipped, [slot]: id } } });
  await updateDoc(userRef(uid), { [`pet.equipped.${slot}`]: id });
}

export type PetMeta = Partial<Pick<Pet, 'name' | 'guideSeen' | 'hints'>>;

/** Changes the parts of Pip that cost nothing: its name, and what the guide has shown. */
export async function updatePetMeta(uid: string, meta: PetMeta): Promise<void> {
  const profile = liveProfile();
  if (!profile.pet) throw new PetError('no-pet');
  if (meta.name !== undefined && !validPetName(meta.name)) throw new PetError('bad-name');
  const next: Pet = {
    ...profile.pet,
    ...meta,
    name: meta.name !== undefined ? meta.name.trim() : profile.pet.name,
  };
  if (isGuestUid(uid)) return patchGuestProfile({ pet: next });
  const fields: Record<string, unknown> = {};
  if (meta.name !== undefined) fields['pet.name'] = next.name;
  if (meta.guideSeen !== undefined) fields['pet.guideSeen'] = meta.guideSeen;
  if (meta.hints !== undefined) fields['pet.hints'] = meta.hints;
  if (Object.keys(fields).length > 0) await updateDoc(userRef(uid), fields);
}

/** Collects the coins of a finished quest. A claim can only be made once. */
export async function claimQuest(uid: string, claim: ClaimRef, amount: number): Promise<void> {
  const profile = liveProfile();
  const coins = profile.coins + amount;
  if (isGuestUid(uid)) return claimGuestQuest(claim.id, amount, coins);
  const batch = writeBatch(db);
  batch.set(doc(claimsCollection(uid), claim.id), {
    kind: claim.kind,
    quest: claim.quest,
    period: claim.period,
    amount,
    createdAt: serverTimestamp(),
  });
  batch.update(userRef(uid), { coins, lastClaimId: claim.id });
  await batch.commit();
}

/** Streams which quest rewards were already collected (claim id -> coins). */
export function subscribeToClaims(
  uid: string,
  onClaims: (claimed: Record<string, number>) => void,
  onError: (error: unknown) => void,
): () => void {
  if (isGuestUid(uid)) return subscribeToGuestClaims(onClaims);
  const recent = query(claimsCollection(uid), orderBy('createdAt', 'desc'), limit(CLAIMS_LIMIT));
  return onSnapshot(
    recent,
    (snapshot) => {
      const claimed: Record<string, number> = {};
      for (const document of snapshot.docs) {
        const amount = document.data().amount;
        claimed[document.id] = typeof amount === 'number' ? amount : 0;
      }
      onClaims(claimed);
    },
    onError,
  );
}
