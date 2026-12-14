import { z } from 'zod';

import { ageFromBirthday, MIN_AGE } from '@/lib/dates';

/**
 * Shared validation. The same schemas drive the forms and guard Firestore
 * writes (see the api.ts files under src/features).
 */

export const USERNAME_MIN = 3;
export const USERNAME_MAX = 20;
export const PASSWORD_MIN = 8;

/** Lowercase form of a typed username, used as the `usernames/{id}` doc ID. */
export function normalizeUsername(value: string): string {
  return value.trim().toLowerCase();
}

export const usernameSchema = z
  .string()
  .min(USERNAME_MIN, `Username must be at least ${USERNAME_MIN} characters`)
  .max(USERNAME_MAX, `Username must be at most ${USERNAME_MAX} characters`)
  .regex(/^[a-z0-9_]+$/, 'Use only lowercase letters, numbers and underscores');

export const emailSchema = z
  .string()
  .trim()
  .min(1, 'Enter your email')
  .pipe(z.email('Enter a valid email address'));

export const passwordSchema = z
  .string()
  .min(PASSWORD_MIN, `Password must be at least ${PASSWORD_MIN} characters`)
  .regex(/[A-Za-z]/, 'Password must include a letter')
  .regex(/[0-9]/, 'Password must include a number');

export const sexSchema = z.enum(['male', 'female'], { error: 'Select one' });
export type Sex = z.infer<typeof sexSchema>;

export const birthdaySchema = z
  .date({ error: 'Select your birthday' })
  .refine((d) => d.getTime() <= Date.now(), 'Birthday cannot be in the future')
  .refine((d) => ageFromBirthday(d) >= MIN_AGE, `You must be at least ${MIN_AGE} years old`)
  .refine((d) => ageFromBirthday(d) <= 120, 'Enter a valid birthday');

/** Boolean (not a literal) so a form can start unchecked. */
const consentSchema = z
  .boolean()
  .refine((accepted) => accepted, 'You must accept the Privacy Policy to continue');

/** Fields shared by registration and the post-Google profile setup. */
export const profileSetupSchema = z.object({
  username: usernameSchema,
  sex: sexSchema,
  birthday: birthdaySchema,
  acceptedTerms: consentSchema,
});
export type ProfileSetupValues = z.infer<typeof profileSetupSchema>;

export const registerSchema = profileSetupSchema
  .extend({
    email: emailSchema,
    password: passwordSchema,
    confirmPassword: z.string().min(1, 'Confirm your password'),
  })
  .refine((v) => v.password === v.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match',
  });
export type RegisterValues = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  /** Username or email. */
  identifier: z.string().trim().min(1, 'Enter your username or email'),
  password: z.string().min(1, 'Enter your password'),
});
export type LoginValues = z.infer<typeof loginSchema>;

export const forgotPasswordSchema = z.object({ email: emailSchema });
export type ForgotPasswordValues = z.infer<typeof forgotPasswordSchema>;

/** What the client may write when it creates `users/{uid}`. Validated before every write. */
export const newUserProfileSchema = z.object({
  username: usernameSchema,
  email: emailSchema,
  sex: sexSchema,
  birthday: birthdaySchema,
});
export type NewUserProfile = z.infer<typeof newUserProfileSchema>;
