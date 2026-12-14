import { z } from 'zod';

import { ageFromBirthday, MIN_AGE } from '@/lib/dates';
import { MUSCLE_IDS, type MuscleId } from '@/lib/muscles';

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

// ---- Weekly plan (users/{uid}/plan/{day}) --------------------------------

export const EXERCISE_NAME_MAX = 50;
export const DAY_TITLE_MAX = 30;
export const MAX_EXERCISES_PER_DAY = 30;
export const MAX_SETS = 20;
export const MAX_REPS = 100;
export const MAX_WEIGHT_KG = 1000;

export const muscleIdSchema = z.enum(MUSCLE_IDS as [MuscleId, ...MuscleId[]]);

/** Muscles can be primary or secondary for an exercise, not both. */
function noOverlap(v: { primaryMuscles: MuscleId[]; secondaryMuscles: MuscleId[] }): boolean {
  return !v.primaryMuscles.some((m) => v.secondaryMuscles.includes(m));
}

export const planExerciseSchema = z
  .object({
    id: z.string().min(1),
    name: z
      .string()
      .trim()
      .min(1, 'Enter a name')
      .max(EXERCISE_NAME_MAX, `Name must be at most ${EXERCISE_NAME_MAX} characters`),
    sets: z
      .number({ error: 'Enter the number of sets' })
      .int('Sets must be a whole number')
      .min(1, 'At least 1 set')
      .max(MAX_SETS, `At most ${MAX_SETS} sets`),
    reps: z
      .number({ error: 'Enter the number of reps' })
      .int('Reps must be a whole number')
      .min(1, 'At least 1 rep')
      .max(MAX_REPS, `At most ${MAX_REPS} reps`),
    /** Kilograms. Omitted for bodyweight work. */
    targetWeight: z.number().min(0).max(MAX_WEIGHT_KG).optional(),
    primaryMuscles: z.array(muscleIdSchema).min(1, 'Pick at least one primary muscle'),
    secondaryMuscles: z.array(muscleIdSchema),
    order: z.number().int().min(0),
  })
  .refine(noOverlap, {
    path: ['secondaryMuscles'],
    message: 'A muscle cannot be both primary and secondary',
  });
export type PlanExercise = z.infer<typeof planExerciseSchema>;

const dayTitleSchema = z
  .string()
  .trim()
  .max(DAY_TITLE_MAX, `Title must be at most ${DAY_TITLE_MAX} characters`);

export const planDaySchema = z
  .object({
    title: dayTitleSchema.min(1, 'Give this day a title'),
    restDay: z.boolean(),
    exercises: z.array(planExerciseSchema).max(MAX_EXERCISES_PER_DAY, 'Too many exercises'),
  })
  .refine((d) => !d.restDay || d.exercises.length === 0, {
    path: ['exercises'],
    message: 'A rest day has no exercises',
  })
  .refine((d) => d.restDay || d.exercises.length > 0, {
    path: ['exercises'],
    message: 'Add at least one exercise, or mark this as a rest day',
  });
export type PlanDay = z.infer<typeof planDaySchema>;

/** The day editor's own fields. Exercises are validated with the whole day on save. */
export const planDayHeaderSchema = z
  .object({ title: dayTitleSchema, restDay: z.boolean() })
  .refine((d) => d.restDay || d.title.length > 0, {
    path: ['title'],
    message: 'Give this day a title',
  });
export type PlanDayHeaderValues = z.infer<typeof planDayHeaderSchema>;

// ---- Workout sessions (users/{uid}/sessions/{id}) -------------------------

export const MAX_SESSION_EXERCISES = 40;

export const sessionSetSchema = z.object({
  reps: z.number().int().min(0).max(MAX_REPS),
  /** Kilograms. 0 for bodyweight work. */
  weight: z.number().min(0).max(MAX_WEIGHT_KG),
  done: z.boolean(),
});
export type SessionSet = z.infer<typeof sessionSetSchema>;

export const sessionExerciseSchema = z.object({
  exerciseId: z.string().min(1),
  name: z.string().trim().min(1).max(EXERCISE_NAME_MAX),
  primaryMuscles: z.array(muscleIdSchema),
  secondaryMuscles: z.array(muscleIdSchema),
  sets: z.array(sessionSetSchema).min(1).max(MAX_SETS),
});
export type SessionExercise = z.infer<typeof sessionExerciseSchema>;

/** Everything in a saved session except the two timestamps, which the API converts. */
export const sessionContentSchema = z.object({
  title: z.string().trim().min(1).max(DAY_TITLE_MAX),
  dayOfWeek: z.enum(['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun']),
  exercises: z.array(sessionExerciseSchema).min(1).max(MAX_SESSION_EXERCISES),
  totalVolume: z.number().min(0),
  totalSets: z.number().int().min(0),
  xpEarned: z.number().int().min(0),
});
export type SessionContent = z.infer<typeof sessionContentSchema>;
