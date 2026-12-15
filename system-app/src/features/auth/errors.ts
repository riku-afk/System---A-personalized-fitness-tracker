export type AppAuthErrorCode =
  | 'username-taken'
  | 'invalid-credentials'
  | 'google-not-configured'
  | 'google-no-token'
  | 'missing-email'
  | 'wrong-password'
  | 'google-cancelled'
  | 'no-password-login';

/** Errors the auth API raises itself (as opposed to Firebase's own). */
export class AppAuthError extends Error {
  readonly code: AppAuthErrorCode;

  constructor(code: AppAuthErrorCode) {
    super(code);
    this.name = 'AppAuthError';
    this.code = code;
  }
}

const MESSAGES: Record<string, string> = {
  // Own errors
  'username-taken': 'That username is already taken. Try another one.',
  'invalid-credentials': 'Incorrect username/email or password.',
  'google-not-configured': 'Google sign-in is not configured for this build.',
  'google-no-token': 'Google did not return a sign-in token. Please try again.',
  'missing-email': 'Your account has no email address, so it cannot be used here.',
  'wrong-password': 'Your current password is incorrect.',
  'google-cancelled': 'Google sign-in was cancelled.',
  'no-password-login': 'This account signs in with Google, so it has no password to change.',
  // Firebase Auth
  'auth/invalid-credential': 'Incorrect username/email or password.',
  'auth/wrong-password': 'Incorrect username/email or password.',
  'auth/user-not-found': 'Incorrect username/email or password.',
  'auth/invalid-email': 'That email address is not valid.',
  'auth/email-already-in-use': 'An account with this email already exists. Try logging in.',
  'auth/account-exists-with-different-credential':
    'An account with this email already exists. Log in with your email and password instead.',
  'auth/weak-password': 'Choose a stronger password.',
  'auth/user-disabled': 'This account has been disabled.',
  'auth/too-many-requests': 'Too many attempts. Wait a moment and try again.',
  'auth/network-request-failed': 'No connection. Check your internet and try again.',
  'auth/requires-recent-login': 'Please log in again to continue.',
  // Sessions (features/sessions/api.ts)
  'nothing-logged': 'Tick at least one set before finishing.',
  timeout:
    'Could not reach the server. Your workout is still saved on this device. Try finishing again when you are back online.',
  // Splits (features/splits/api.ts)
  'split-gone': 'This split no longer exists.',
  'already-reported': 'You have already reported this split.',
  'no-backup': 'There is no earlier plan to restore.',
  'invalid-split': 'This split is not valid. Check the name, description and days.',
  'failed-precondition':
    'Community splits need a one-time database setup (indexes) that has not been deployed yet.',
  'not-found': 'This split no longer exists.',
  // Firestore
  'permission-denied': 'You do not have permission to do that.',
  unavailable: 'The service is unavailable. Check your connection and try again.',
};

const FALLBACK = 'Something went wrong. Please try again.';

/** Friendly, user-facing text for any error thrown by the auth flow. */
export function authErrorMessage(error: unknown): string {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    const code = String((error as { code: unknown }).code);
    return MESSAGES[code] ?? FALLBACK;
  }
  return FALLBACK;
}
