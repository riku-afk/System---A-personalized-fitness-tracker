import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  runTransaction,
  Timestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';

import { AppAuthError } from '@/features/auth/errors';
import { isGuestUid } from '@/features/guest/guestUser';
import { eraseGuestData, updateGuestProfile, updateGuestSettings } from '@/features/guest/localApi';
import { deleteMySplits, renameAuthorOnSplits } from '@/features/splits/api';
import { DAY_KEYS } from '@/lib/dates';
import { deleteAllDocs } from '@/lib/deleteAll';
import { db } from '@/lib/firebase';
import {
  normalizeUsername,
  profileEditSchema,
  settingsPatchSchema,
  type ProfileEditValues,
  type SettingsPatch,
} from '@/lib/schemas';

/** Profile, settings and account deletion for `users/{uid}`. Screens go through these only. */

const userRef = (uid: string) => doc(db, 'users', uid);
const usernameRef = (username: string) => doc(db, 'usernames', username);

/** Writes only the settings that changed (`settings.theme`, ...), after validating them. */
export async function updateSettings(uid: string, patch: SettingsPatch): Promise<void> {
  const parsed = settingsPatchSchema.parse(patch);
  if (isGuestUid(uid)) return updateGuestSettings(parsed);
  const fields = Object.fromEntries(
    Object.entries(parsed).map(([key, value]) => [`settings.${key}`, value]),
  );
  if (Object.keys(fields).length === 0) return;
  await updateDoc(userRef(uid), fields);
}

export interface ProfileOwner {
  uid: string;
  email: string;
}

/**
 * Saves the profile. A new username is claimed and the old one released in the
 * same transaction, so a name is never shared, lost or left behind. Returns
 * true when the username changed.
 */
export async function updateProfile(
  owner: ProfileOwner,
  currentUsername: string,
  input: ProfileEditValues,
): Promise<boolean> {
  if (isGuestUid(owner.uid)) return updateGuestProfile(input);
  const profile = profileEditSchema.parse({
    ...input,
    username: normalizeUsername(input.username),
  });
  const renamed = profile.username !== currentUsername;

  await runTransaction(db, async (tx) => {
    if (renamed) {
      const wanted = await tx.get(usernameRef(profile.username));
      if (wanted.exists() && wanted.data().uid !== owner.uid) {
        throw new AppAuthError('username-taken');
      }
      const old = await tx.get(usernameRef(currentUsername));
      if (!wanted.exists()) {
        tx.set(usernameRef(profile.username), {
          uid: owner.uid,
          email: owner.email.toLowerCase(),
        });
      }
      if (old.exists() && old.data().uid === owner.uid) tx.delete(usernameRef(currentUsername));
    }
    tx.update(userRef(owner.uid), {
      username: profile.username,
      sex: profile.sex,
      birthday: Timestamp.fromDate(profile.birthday),
    });
  });

  if (renamed) {
    try {
      await renameAuthorOnSplits(owner.uid, profile.username);
    } catch {
      // The rename itself worked. Old splits keep the previous name until they are next edited.
    }
  }
  return renamed;
}

export interface DeleteDataOptions {
  /** Also remove splits the user published. Otherwise they stay, showing the username. */
  deleteSplits: boolean;
}

/**
 * Removes everything the user owns in Firestore: plan, sessions, plan backups,
 * (optionally) splits, the username claim and finally the profile.
 * There are no Cloud Functions, so this runs on the device; each step only
 * deletes what is left, so running it again after a failure is safe.
 */
export async function deleteAccountData(uid: string, options: DeleteDataOptions): Promise<void> {
  if (isGuestUid(uid)) return eraseGuestData();
  await deleteAllDocs(collection(db, 'users', uid, 'sessions'));
  await deleteAllDocs(collection(db, 'users', uid, 'planBackups'));
  await deleteAllDocs(collection(db, 'users', uid, 'claims'));

  const plan = writeBatch(db);
  for (const day of DAY_KEYS) plan.delete(doc(db, 'users', uid, 'plan', day));
  await plan.commit();

  if (options.deleteSplits) await deleteMySplits(uid);

  const profile = await getDoc(userRef(uid));
  const username: unknown = profile.exists() ? profile.data().username : undefined;
  if (typeof username === 'string') {
    const claim = await getDoc(usernameRef(username));
    if (claim.exists() && claim.data().uid === uid) await deleteDoc(usernameRef(username));
  }
  await deleteDoc(userRef(uid));
}
