import type { User } from '@firebase/auth';

import {
  createEmailAccount,
  getCurrentUser,
  isUsernameAvailable,
  signInWithGoogle,
  signInWithIdentifier,
  signOutUser,
} from '@/features/auth/api';
import { AppAuthError } from '@/features/auth/errors';
import {
  createImportedProfile,
  importGuestData,
  inspectAccount,
  wipeAccountProgress,
  type CloudSummary,
  type GuestSnapshot,
  type ImportProgress,
} from '@/features/guest/api';
import { GUEST_UID } from '@/features/guest/guestUser';
import { useOutboxStore } from '@/features/sync/outbox';
import { normalizeUsername } from '@/lib/schemas';
import { useAvatarStore } from '@/store/avatar';
import { useGuestStore } from '@/store/guest';
import { useOnboardingStore } from '@/store/onboarding';
import { useSessionStore } from '@/store/session';

/**
 * Connects the guest account to Google or an email account and moves its data to Firestore.
 *
 * While this runs `guest.upgrading` is set, so the app keeps showing the guest even though a
 * Firebase user is now signed in. The phone's data is only erased after every upload
 * succeeded; any failure leaves it where it is.
 */

export type ConnectMethod =
  | { kind: 'google' }
  | { kind: 'create'; email: string; password: string; username: string }
  | { kind: 'login'; identifier: string; password: string }
  /** Already signed in (the guest data was left behind, or an earlier connect was interrupted). */
  | { kind: 'current' };

/** What to do when the account already has data. */
export type ConflictChoice = 'merge' | 'account' | 'phone';

export type ConnectStep =
  | { status: 'done' }
  | { status: 'cancelled' }
  /** The guest's username belongs to someone else: ask for another one. */
  | { status: 'username-taken'; user: User }
  /** The account has data of its own: ask what to keep. */
  | { status: 'conflict'; user: User; cloud: CloudSummary };

function snapshot(): GuestSnapshot {
  const { profile, plan, sessions, backups } = useGuestStore.getState();
  if (!profile) throw new Error('There is no guest profile to connect.');
  return { profile, plan, sessions, backups };
}

/** What the phone holds, for the choice dialog. */
export function describeGuest(): { level: number; workouts: number; planDays: number } | null {
  const { profile, plan, sessions } = useGuestStore.getState();
  if (!profile) return null;
  return {
    level: profile.level,
    workouts: Math.max(profile.totals.workouts, sessions.length),
    planDays: Object.values(plan).filter(Boolean).length,
  };
}

/** Signs in (or creates the account), then moves the data or reports what needs a decision. */
export async function startConnect(
  method: ConnectMethod,
  onProgress: (progress: ImportProgress) => void,
): Promise<ConnectStep> {
  const guest = useGuestStore.getState();
  // Someone already signed in stays the shown user; only a new sign-in needs the guest held in place.
  if (method.kind !== 'current') guest.setUpgrading(true);
  let signedInHere = false;
  try {
    let user: User | null;
    if (method.kind === 'current') {
      user = getCurrentUser();
    } else if (method.kind === 'google') {
      if ((await signInWithGoogle()) === 'cancelled') {
        guest.setUpgrading(false);
        return { status: 'cancelled' };
      }
      signedInHere = true;
      user = getCurrentUser();
    } else if (method.kind === 'create') {
      const username = normalizeUsername(method.username);
      // Before an account exists, so a taken name does not leave one behind.
      if (!(await isUsernameAvailable(username))) throw new AppAuthError('username-taken');
      user = await createEmailAccount(method.email, method.password);
      signedInHere = true;
      useGuestStore.getState().patchProfile({ username });
    } else {
      await signInWithIdentifier(method.identifier, method.password);
      signedInHere = true;
      user = getCurrentUser();
    }
    if (!user) throw new Error('Not signed in.');
    return await afterSignIn(user, onProgress);
  } catch (error) {
    await abandon(signedInHere);
    throw error;
  }
}

async function afterSignIn(
  user: User,
  onProgress: (progress: ImportProgress) => void,
): Promise<ConnectStep> {
  const cloud = await inspectAccount(user.uid);
  if (!cloud.profile) return chooseUsername(user, snapshot().profile.username, onProgress);
  if (cloud.hasData) return { status: 'conflict', user, cloud };
  // An account with a profile but nothing in it: just fill it.
  await importGuestData(user.uid, snapshot(), 'merge', onProgress);
  return finish(user);
}

/** Creates the profile for a new account with `username` (taken names ask again). */
export async function chooseUsername(
  user: User,
  username: string,
  onProgress: (progress: ImportProgress) => void,
): Promise<ConnectStep> {
  const wanted = normalizeUsername(username);
  try {
    // A name someone else holds fails inside the transaction; one left by an interrupted
    // attempt is already ours and goes through.
    const guest = snapshot();
    await createImportedProfile(user, guest.profile, wanted);
    await importGuestData(user.uid, guest, 'replace', onProgress);
    return finish(user);
  } catch (error) {
    if (error instanceof AppAuthError && error.code === 'username-taken') {
      return { status: 'username-taken', user };
    }
    throw error;
  }
}

/** Carries out the user's decision for an account that already has data. */
export async function resolveConflict(
  user: User,
  choice: ConflictChoice,
  cloud: CloudSummary,
  onProgress: (progress: ImportProgress) => void,
): Promise<ConnectStep> {
  if (choice === 'account') return finish(user);
  if (choice === 'merge') {
    await importGuestData(user.uid, snapshot(), 'merge', onProgress);
    return finish(user);
  }
  // The phone's data replaces the account's: the account keeps its name, sex and birthday.
  const profile = cloud.profile;
  if (!profile) throw new Error('The account has no profile.');
  const guest = snapshot();
  await wipeAccountProgress(user.uid);
  await createImportedProfile(user, guest.profile, profile.username, {
    sex: profile.sex,
    birthday: profile.birthday,
  });
  await importGuestData(user.uid, guest, 'replace', onProgress);
  return finish(user);
}

/** Stops a connect that is waiting for the user: the guest carries on as before. */
export async function abandon(signOut: boolean): Promise<void> {
  if (signOut) {
    try {
      await signOutUser();
    } catch {
      // Already signed out.
    }
  }
  useGuestStore.getState().setUpgrading(false);
}

/**
 * Everything is in the account: hand the workout in progress, queued workouts and the
 * picture to it, then forget the guest and let the app switch over.
 */
function finish(user: User): ConnectStep {
  const guest = useGuestStore.getState();

  const active = useSessionStore.getState().session;
  if (active?.uid === GUEST_UID) {
    useSessionStore.setState({ session: { ...active, uid: user.uid } });
  }
  const uploaded = new Set(guest.sessions.map((s) => s.id));
  const outbox = useOutboxStore.getState();
  for (const job of outbox.jobs.filter((j) => j.uid === GUEST_UID)) {
    outbox.remove(job.id);
    if (!uploaded.has(job.id)) {
      outbox.enqueue({
        id: job.id,
        uid: user.uid,
        session: { ...job.session, uid: user.uid },
        finishedAt: job.finishedAt,
      });
    }
  }

  const avatars = useAvatarStore.getState();
  const picture = avatars.byUid[GUEST_UID];
  if (picture && !avatars.byUid[user.uid]) avatars.setAvatar(user.uid, picture);
  avatars.remove(GUEST_UID);
  // They already answered as a guest: the account keeps the answer and is not asked again.
  useOnboardingStore.getState().moveLevel(GUEST_UID, user.uid);

  // The guest is gone; the app now shows the signed-in user.
  guest.erase();
  guest.setUpgrading(false);
  return { status: 'done' };
}
