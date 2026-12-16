import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';

import { emptyWeekPlan, type WeekPlan } from '@/features/plan/anatomy';
import { isGuestUid } from '@/features/guest/guestUser';
import {
  deleteGuestPlanDay,
  saveGuestPlanDay,
  subscribeToGuestPlan,
} from '@/features/guest/localApi';
import { isDayKey, type DayKey } from '@/lib/dates';
import { db } from '@/lib/firebase';
import { planDaySchema, type PlanDay } from '@/lib/schemas';

/** `users/{uid}/plan/{mon..sun}`. Screens go through these functions only. */

const planCollection = (uid: string) => collection(db, 'users', uid, 'plan');
export const planDocRef = (uid: string, day: DayKey) => doc(db, 'users', uid, 'plan', day);

/** Parses a stored day. Returns null for anything that no longer matches the schema. */
export function parsePlanDay(data: unknown): PlanDay | null {
  const result = planDaySchema.safeParse(data);
  return result.success ? result.data : null;
}

export function subscribeToPlan(
  uid: string,
  onPlan: (plan: WeekPlan) => void,
  onError: (error: unknown) => void,
): () => void {
  if (isGuestUid(uid)) return subscribeToGuestPlan(onPlan);
  return onSnapshot(
    planCollection(uid),
    (snapshot) => {
      const plan = emptyWeekPlan();
      for (const document of snapshot.docs) {
        if (isDayKey(document.id)) plan[document.id] = parsePlanDay(document.data());
      }
      onPlan(plan);
    },
    onError,
  );
}

/** Reassigns `order` from list position and validates. Throws if the day is invalid. */
export function planDayData(input: PlanDay): PlanDay {
  return planDaySchema.parse({
    ...input,
    exercises: input.exercises.map((exercise, order) => ({ ...exercise, order })),
  });
}

/** Validates, then writes the day. */
export async function savePlanDay(uid: string, day: DayKey, input: PlanDay): Promise<void> {
  const data = planDayData(input);
  if (isGuestUid(uid)) return saveGuestPlanDay(day, data);
  await setDoc(planDocRef(uid, day), { ...data, updatedAt: serverTimestamp() });
}

export async function deletePlanDay(uid: string, day: DayKey): Promise<void> {
  if (isGuestUid(uid)) return deleteGuestPlanDay(day);
  await deleteDoc(planDocRef(uid, day));
}
