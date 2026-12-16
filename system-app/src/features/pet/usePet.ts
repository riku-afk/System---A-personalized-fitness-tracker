import {
  currentFullness,
  currentHappiness,
  moodOf,
  stageForLevel,
  type Pet,
  type PetMood,
  type PetStage,
} from '@/features/pet/pet';
import { useNow } from '@/lib/useNow';
import { useAuthStore } from '@/store/auth';

export interface PetView {
  pet: Pet;
  stage: PetStage;
  mood: PetMood;
  fullness: number;
  happiness: number;
  level: number;
  coins: number;
  /** The time everything above was worked out for, epoch ms. */
  now: number;
}

/** Pip as it looks right now, refreshed every half minute. Null until Pip has hatched. */
export function usePet(refreshMs = 30_000): PetView | null {
  const profile = useAuthStore((s) => s.profile);
  const now = useNow(refreshMs);
  const pet = profile?.pet ?? null;
  if (!profile || !pet) return null;
  return {
    pet,
    stage: stageForLevel(profile.level),
    mood: moodOf(pet, now),
    fullness: currentFullness(pet, now),
    happiness: currentHappiness(pet, now),
    level: profile.level,
    coins: profile.coins,
    now,
  };
}
