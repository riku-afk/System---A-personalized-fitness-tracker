import type { User } from '@firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  Timestamp,
  writeBatch,
} from 'firebase/firestore';

import { profileFromData } from '@/features/auth/profile';
import type { UserProfile } from '@/features/auth/types';
import { createProfile } from '@/features/auth/api';
import { levelProgress } from '@/features/gamification/levels';
import { planDayData, planDocRef, parsePlanDay } from '@/features/plan/api';
import type { WeekPlan } from '@/features/plan/anatomy';
import type { Session } from '@/features/sessions/logic';
import { backupContentFromPlan } from '@/features/splits/logic';
import type { GuestBackup, GuestProfile } from '@/store/guest';
import { DAY_KEYS } from '@/lib/dates';
import { deleteAllDocs } from '@/lib/deleteAll';
import { db } from '@/lib/firebase';
import { newId } from '@/lib/ids';
import { planBackupContentSchema, sessionContentSchema } from '@/lib/schemas';

/**
 * Moves the guest account's data into a real account (`users/{uid}`). Only the connect flow
 * (`connect.ts`) calls this. Everything is safe to run again after a failure: sessions that
 * already arrived are skipped, so nothing is counted twice.
 */

const userRef = (uid: string) => doc(db, 'users', uid);
const sessionsCollection = (uid: string) => collection(db, 'users', uid, 'sessions');
const backupsCollection = (uid: string) => collection(db, 'users', uid, 'planBackups');
const planCollection = (uid: string) => collection(db, 'users', uid, 'plan');
const claimsCollection = (uid: string) => collection(db, 'users', uid, 'claims');

/** What the account already holds, to decide whether the user has to choose. */
export interface CloudSummary {
  /** Null when the account has no (complete) profile yet. */
  profile: UserProfile | null;
  planDays: number;
  hasSessions: boolean;
  /** Anything worth protecting: progress, workouts or a plan. */
  hasData: boolean;
}

export async function inspectAccount(uid: string): Promise<CloudSummary> {
  const [profileSnap, planSnap, sessionSnap] = await Promise.all([
    getDoc(userRef(uid)),
    getDocs(planCollection(uid)),
    getDocs(query(sessionsCollection(uid), limit(1))),
  ]);
  const profile = profileSnap.exists() ? profileFromData(uid, profileSnap.data()) : null;
  const planDays = planSnap.docs.filter((d) => parsePlanDay(d.data()) !== null).length;
  const hasSessions = !sessionSnap.empty;
  const hasData =
    profile !== null &&
    (profile.xp > 0 || profile.totals.workouts > 0 || planDays > 0 || hasSessions);
  return { profile, planDays, hasSessions, hasData };
}

export interface GuestSnapshot {
  profile: GuestProfile;
  plan: WeekPlan;
  sessions: Session[];
  backups: GuestBackup[];
}

export interface ImportProgress {
  done: number;
  total: number;
}

/** Streak of the two that was kept up more recently; the best of the two bests. */
export function mergeStreak(
  a: UserProfile['streak'],
  b: UserProfile['streak'],
): UserProfile['streak'] {
  const best = Math.max(a.best, b.best);
  const newer = (a.lastWorkoutDate ?? '') >= (b.lastWorkoutDate ?? '') ? a : b;
  return {
    current: Math.min(newer.current, best),
    best,
    lastWorkoutDate: newer.lastWorkoutDate,
  };
}

/** Every badge from either side, keeping the earlier date. */
export function mergeAchievements(
  a: Record<string, string>,
  b: Record<string, string>,
): Record<string, string> {
  const merged = { ...a };
  for (const [id, date] of Object.entries(b)) {
    if (!(id in merged) || date < merged[id]) merged[id] = date;
  }
  return merged;
}

/** A saved workout as it is written for an import. Times never lie in the future. */
function importedSessionData(session: Session, now: number) {
  const content = sessionContentSchema.parse({
    title: session.title,
    dayOfWeek: session.dayOfWeek,
    exercises: session.exercises,
    totalVolume: session.totalVolume,
    totalSets: session.totalSets,
    xpEarned: session.xpEarned,
  });
  const endedAt = Math.min(session.endedAt, now - 60_000);
  const startedAt = Math.min(session.startedAt, endedAt);
  return {
    ...content,
    startedAt: Timestamp.fromMillis(startedAt),
    endedAt: Timestamp.fromMillis(endedAt),
    // Lets a workout older than 90 days in (see the rules): it carries no XP by itself.
    imported: true,
  };
}

/**
 * Removes the account's workouts, plan, backups and profile so the phone's data can take
 * their place. The username claim stays, so the name remains theirs for the new profile.
 */
export async function wipeAccountProgress(uid: string): Promise<void> {
  await deleteAllDocs(sessionsCollection(uid));
  await deleteAllDocs(backupsCollection(uid));
  await deleteAllDocs(claimsCollection(uid));
  const plan = writeBatch(db);
  for (const day of DAY_KEYS) plan.delete(planDocRef(uid, day));
  await plan.commit();
  await deleteDoc(userRef(uid));
}

/** Creates the profile for a new account from the guest's details, with no XP yet. */
export async function createImportedProfile(
  user: User,
  guest: GuestProfile,
  username: string,
  identity?: Pick<UserProfile, 'sex' | 'birthday'>,
): Promise<void> {
  await createProfile(user, {
    username,
    sex: identity?.sex ?? guest.sex,
    birthday: identity?.birthday ?? new Date(guest.birthday),
    settings: guest.settings,
  });
}

/**
 * Uploads the guest's plan, plan backups and workouts into an account whose profile exists.
 *
 * - `replace`: the phone's data is the account's data (new or just wiped account).
 * - `merge`: the account keeps what it has; the phone's plan fills its empty days and the
 *   phone's workouts are added.
 *
 * Each workout is written together with the profile change it earns, one batch each, the
 * only way the rules let XP rise.
 */
export async function importGuestData(
  uid: string,
  guest: GuestSnapshot,
  mode: 'replace' | 'merge',
  onProgress: (progress: ImportProgress) => void,
): Promise<void> {
  const now = Date.now();

  // 1. Plan
  const cloudPlan = await getDocs(planCollection(uid));
  const taken = new Set(cloudPlan.docs.filter((d) => parsePlanDay(d.data())).map((d) => d.id));
  const planBatch = writeBatch(db);
  let planWrites = 0;
  for (const day of DAY_KEYS) {
    const value = guest.plan[day];
    if (!value || (mode === 'merge' && taken.has(day))) continue;
    planBatch.set(planDocRef(uid, day), { ...planDayData(value), updatedAt: serverTimestamp() });
    planWrites += 1;
  }
  if (planWrites > 0) await planBatch.commit();

  // 2. Plan backups (only for an account that starts from the phone's data)
  if (mode === 'replace') {
    const existing = await getDocs(query(backupsCollection(uid), limit(1)));
    if (existing.empty) {
      for (const backup of [...guest.backups].reverse()) {
        const content = planBackupContentSchema.parse(
          backupContentFromPlan(backup.days, backup.source.slice(0, 60)),
        );
        const batch = writeBatch(db);
        batch.set(doc(backupsCollection(uid), newId()), {
          ...content,
          createdAt: serverTimestamp(),
        });
        await batch.commit();
      }
    }
  }

  // 3. Workouts, oldest first, each with the profile change it earns
  const profileSnap = await getDoc(userRef(uid));
  const cloudProfile = profileSnap.exists() ? profileFromData(uid, profileSnap.data()) : null;
  if (!cloudProfile) throw new Error('The account has no profile to import into.');

  const known = new Set((await getDocs(sessionsCollection(uid))).docs.map((d) => d.id));
  const todo = [...guest.sessions]
    .filter((s) => !known.has(s.id))
    .sort((a, b) => a.startedAt - b.startedAt);

  let xp = cloudProfile.xp;
  let totals = { ...cloudProfile.totals };
  onProgress({ done: 0, total: todo.length });
  for (const [index, session] of todo.entries()) {
    xp += session.xpEarned;
    totals = {
      workouts: totals.workouts + 1,
      sets: totals.sets + session.totalSets,
      volume: totals.volume + session.totalVolume,
      seconds:
        totals.seconds + Math.max(0, Math.round((session.endedAt - session.startedAt) / 1000)),
    };
    const batch = writeBatch(db);
    batch.set(doc(sessionsCollection(uid), session.id), importedSessionData(session, now));
    batch.update(userRef(uid), {
      xp,
      level: levelProgress(xp).level,
      totals,
      lastSessionId: session.id,
    });
    await batch.commit();
    onProgress({ done: index + 1, total: todo.length });
  }

  // 4. Streak, badges, and (for the phone's data) the exact lifetime totals
  const final =
    mode === 'replace'
      ? {
          streak: guest.profile.streak,
          achievements: guest.profile.achievements,
          // Never below what the uploaded workouts add up to.
          totals: {
            workouts: Math.max(guest.profile.totals.workouts, totals.workouts),
            sets: Math.max(guest.profile.totals.sets, totals.sets),
            volume: Math.max(guest.profile.totals.volume, totals.volume),
            seconds: Math.max(guest.profile.totals.seconds, totals.seconds),
          },
        }
      : {
          streak: mergeStreak(cloudProfile.streak, guest.profile.streak),
          achievements: mergeAchievements(cloudProfile.achievements, guest.profile.achievements),
          totals,
        };
  await writeBatch(db).update(userRef(uid), final).commit();

  // 5. Pip and coins, once. The rules let this one write set them, and never again.
  const carry = petImport(cloudProfile, guest.profile, mode);
  if (carry) await writeBatch(db).update(userRef(uid), carry).commit();
}

/**
 * What to write so Pip and the coins from the phone arrive in the account, or null when there
 * is nothing to bring. A new or replaced account takes the phone's Pip and coins. An account
 * that already has data keeps its own Pip, and gets the phone's coins added to its own.
 */
export function petImport(
  cloud: UserProfile,
  guest: GuestProfile,
  mode: 'replace' | 'merge',
): Record<string, unknown> | null {
  const pet = mode === 'replace' ? guest.pet : (cloud.pet ?? guest.pet);
  const coins = mode === 'replace' ? guest.coins : cloud.coins + guest.coins;
  const lastRewardDay =
    mode === 'replace' ? guest.lastRewardDay : Math.max(cloud.lastRewardDay, guest.lastRewardDay);
  // Nothing on the phone to bring, and nothing to change on the account.
  if (!guest.pet && guest.coins === 0 && lastRewardDay === cloud.lastRewardDay) return null;
  const fields: Record<string, unknown> = {
    coins,
    lastRewardDay,
    coinsImportedAt: serverTimestamp(),
  };
  if (pet) fields.pet = pet;
  return fields;
}
