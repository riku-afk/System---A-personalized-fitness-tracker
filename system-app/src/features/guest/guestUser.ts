import type { User } from '@firebase/auth';

/**
 * The one local account a phone can have before the user connects Google or email.
 * It has no Firebase account behind it: everything lives in `useGuestStore`.
 */
export const GUEST_UID = 'guest-local';

export function isGuestUid(uid: string | null | undefined): boolean {
  return uid === GUEST_UID;
}

/**
 * Stands in for the Firebase user while the app runs as a guest, so screens that only need
 * a uid keep working. Nothing may use it as a real Firebase `User` (no token, no providers).
 */
export const GUEST_USER = {
  uid: GUEST_UID,
  email: null,
  displayName: null,
  providerData: [],
  isAnonymous: false,
} as unknown as User; // A deliberate stand-in; only `uid` is read for guests.
