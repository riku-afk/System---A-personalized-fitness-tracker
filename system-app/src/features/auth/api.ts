import {
  createUserWithEmailAndPassword,
  deleteUser,
  EmailAuthProvider,
  GoogleAuthProvider,
  onAuthStateChanged,
  reauthenticateWithCredential,
  sendPasswordResetEmail,
  signInWithCredential,
  signInWithEmailAndPassword,
  signOut,
  updatePassword,
  type User,
} from '@firebase/auth';
import { GoogleSignin } from '@react-native-google-signin/google-signin';
import {
  doc,
  getDoc,
  onSnapshot,
  runTransaction,
  serverTimestamp,
  Timestamp,
} from 'firebase/firestore';

import { AppAuthError } from '@/features/auth/errors';
import { isGuestUid } from '@/features/guest/guestUser';
import { subscribeToGuestProfile } from '@/features/guest/localApi';
import { profileFromData } from '@/features/auth/profile';
import type { UserProfile } from '@/features/auth/types';
import { googleClientIds } from '@/lib/env';
import { auth, db } from '@/lib/firebase';
import {
  newUserProfileSchema,
  normalizeUsername,
  type RegisterValues,
  type Sex,
} from '@/lib/schemas';

/**
 * Auth and profile access. Screens never touch Firebase directly.
 *
 * Spark plan (no Cloud Functions): `usernames/{name}` stores `{ uid, email }`
 * and is readable with `get` only, so a username can be turned into an email at
 * login without listing accounts. See PLAN.md section 7.
 */

const usernameRef = (username: string) => doc(db, 'usernames', username);
const userRef = (uid: string) => doc(db, 'users', uid);

export function subscribeToAuth(callback: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, callback);
}

/** Streams `users/{uid}`; `null` means the profile does not exist or is incomplete. */
export function subscribeToProfile(
  uid: string,
  onProfile: (profile: UserProfile | null) => void,
  onError: (error: unknown) => void,
): () => void {
  if (isGuestUid(uid)) return subscribeToGuestProfile(onProfile);
  return onSnapshot(
    userRef(uid),
    (snapshot) => onProfile(snapshot.exists() ? profileFromData(uid, snapshot.data()) : null),
    onError,
  );
}

export async function lookupEmailByUsername(username: string): Promise<string | null> {
  const snapshot = await getDoc(usernameRef(normalizeUsername(username)));
  if (!snapshot.exists()) return null;
  const email: unknown = snapshot.data().email;
  return typeof email === 'string' ? email : null;
}

export async function isUsernameAvailable(username: string): Promise<boolean> {
  const snapshot = await getDoc(usernameRef(normalizeUsername(username)));
  return !snapshot.exists();
}

/** Logs in with an email, or with a username that is first resolved to its email. */
export async function signInWithIdentifier(identifier: string, password: string): Promise<void> {
  const trimmed = identifier.trim();
  let email = trimmed;
  if (!trimmed.includes('@')) {
    const found = await lookupEmailByUsername(trimmed);
    // Same error as a wrong password, so usernames cannot be probed.
    if (!found) throw new AppAuthError('invalid-credentials');
    email = found;
  }
  await signInWithEmailAndPassword(auth, email, password);
}

export interface ProfileInput {
  username: string;
  sex: Sex;
  birthday: Date;
  /** Starting settings; a new account normally gets the defaults. */
  settings?: UserProfile['settings'];
}

/**
 * Claims the username and creates `users/{uid}` in one transaction, so a
 * username can never be shared and a profile never exists without its claim.
 */
export async function createProfile(user: User, input: ProfileInput): Promise<void> {
  if (!user.email) throw new AppAuthError('missing-email');

  const profile = newUserProfileSchema.parse({
    username: normalizeUsername(input.username),
    email: user.email.toLowerCase(),
    sex: input.sex,
    birthday: input.birthday,
  });

  const claim = usernameRef(profile.username);
  await runTransaction(db, async (tx) => {
    const existing = await tx.get(claim);
    if (existing.exists() && existing.data().uid !== user.uid) {
      throw new AppAuthError('username-taken');
    }
    if (!existing.exists()) {
      tx.set(claim, { uid: user.uid, email: profile.email });
    }
    tx.set(userRef(user.uid), {
      username: profile.username,
      email: profile.email,
      sex: profile.sex,
      birthday: Timestamp.fromDate(profile.birthday),
      profileComplete: true,
      createdAt: serverTimestamp(),
      consentAcceptedAt: serverTimestamp(),
      xp: 0,
      level: 1,
      streak: { current: 0, best: 0, lastWorkoutDate: null },
      totals: { workouts: 0, sets: 0, volume: 0, seconds: 0 },
      achievements: {},
      settings: input.settings ?? { theme: 'system', notifications: false, reminderTime: '18:00' },
    });
  });
}

export async function registerWithEmail(values: RegisterValues): Promise<void> {
  const username = normalizeUsername(values.username);
  // Fail early, before an auth account exists. The transaction in createProfile
  // is the real guard against races.
  if (!(await isUsernameAvailable(username))) throw new AppAuthError('username-taken');

  const credential = await createUserWithEmailAndPassword(
    auth,
    values.email.trim(),
    values.password,
  );
  await createProfile(credential.user, {
    username,
    sex: values.sex,
    birthday: values.birthday,
  });
}

/** Creates the sign-in account only. The caller writes the profile (see `createProfile`). */
export async function createEmailAccount(email: string, password: string): Promise<User> {
  const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
  return credential.user;
}

export async function signInWithGoogle(): Promise<'signed-in' | 'cancelled'> {
  if (!googleClientIds.web) throw new AppAuthError('google-not-configured');

  GoogleSignin.configure({ webClientId: googleClientIds.web });
  await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
  const response = await GoogleSignin.signIn();
  if (response.type !== 'success') return 'cancelled';

  const idToken = response.data.idToken;
  if (!idToken) throw new AppAuthError('google-no-token');

  await signInWithCredential(auth, GoogleAuthProvider.credential(idToken));
  return 'signed-in';
}

export async function sendPasswordReset(email: string): Promise<void> {
  await sendPasswordResetEmail(auth, email.trim());
}

export async function signOutUser(): Promise<void> {
  try {
    await GoogleSignin.signOut();
  } catch {
    // Not signed in with Google, or the native module is unavailable. Ignore.
  }
  await signOut(auth);
}

export function getCurrentUser(): User | null {
  return auth.currentUser;
}

/** Whether the account signs in with an email and password (as opposed to Google only). */
export function hasPasswordLogin(user: User | null): boolean {
  return !!user?.providerData.some((p) => p.providerId === 'password');
}

const WRONG_PASSWORD_CODES = ['auth/wrong-password', 'auth/invalid-credential'];

function isWrongPassword(error: unknown): boolean {
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === 'string' && WRONG_PASSWORD_CODES.includes(code);
}

/** Proves the current user knows their password. Required before sensitive changes. */
export async function reauthenticateWithPassword(user: User, password: string): Promise<void> {
  if (!user.email) throw new AppAuthError('missing-email');
  try {
    await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, password));
  } catch (error) {
    throw isWrongPassword(error) ? new AppAuthError('wrong-password') : error;
  }
}

/** Same, for accounts that signed in with Google: asks Google again. */
export async function reauthenticateWithGoogle(user: User): Promise<void> {
  if (!googleClientIds.web) throw new AppAuthError('google-not-configured');
  GoogleSignin.configure({ webClientId: googleClientIds.web });
  await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
  const response = await GoogleSignin.signIn();
  if (response.type !== 'success') throw new AppAuthError('google-cancelled');
  const idToken = response.data.idToken;
  if (!idToken) throw new AppAuthError('google-no-token');
  await reauthenticateWithCredential(user, GoogleAuthProvider.credential(idToken));
}

export async function changePassword(currentPassword: string, newPassword: string): Promise<void> {
  const user = auth.currentUser;
  if (!user || !hasPasswordLogin(user)) throw new AppAuthError('no-password-login');
  await reauthenticateWithPassword(user, currentPassword);
  await updatePassword(user, newPassword);
}

/** Deletes the Auth account. The caller must have removed the user's data and re-authenticated. */
export async function deleteAuthAccount(): Promise<void> {
  const user = auth.currentUser;
  if (user) await deleteUser(user);
}
