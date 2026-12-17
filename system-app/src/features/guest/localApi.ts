import type { UserProfile } from '@/features/auth/types';
import type { ProfilePatch } from '@/features/gamification/award';
import type { WeekPlan } from '@/features/plan/anatomy';
import { buildSessionContent, type ActiveSession, type Session } from '@/features/sessions/logic';
import { GUEST_UID } from '@/features/guest/guestUser';
import type { DayKey } from '@/lib/dates';
import { newId } from '@/lib/ids';
import {
  DEFAULT_REST_SECONDS,
  normalizeUsername,
  PLAN_BACKUPS_KEPT,
  profileEditSchema,
  profileSetupSchema,
  settingsPatchSchema,
  type PlanDay,
  type ProfileEditValues,
  type SettingsPatch,
} from '@/lib/schemas';
import { useAvatarStore } from '@/store/avatar';
import { useOnboardingStore } from '@/store/onboarding';
import { useGuestStore, type GuestBackup, type GuestProfile } from '@/store/guest';

/**
 * The guest account's side of every data call. `features/*\/api.ts` hand over here when the uid
 * is the guest's, so screens never know the difference. These functions do not validate
 * plan days: the api files do that before calling in.
 */

/** Reads the guest profile as the app's `UserProfile`. */
export function toUserProfile(stored: GuestProfile): UserProfile {
  const { createdAt: _createdAt, birthday, ...rest } = stored;
  return {
    ...rest,
    uid: GUEST_UID,
    email: '',
    birthday: new Date(birthday),
    profileComplete: true,
  };
}

/** Streams the guest profile; `null` until it has been created. */
export function subscribeToGuestProfile(
  onProfile: (profile: UserProfile | null) => void,
): () => void {
  const emit = () => {
    const { profile } = useGuestStore.getState();
    onProfile(profile ? toUserProfile(profile) : null);
  };
  emit();
  return useGuestStore.subscribe((state, previous) => {
    if (state.profile !== previous.profile) emit();
  });
}

export function subscribeToGuestPlan(onPlan: (plan: WeekPlan) => void): () => void {
  onPlan(useGuestStore.getState().plan);
  return useGuestStore.subscribe((state, previous) => {
    if (state.plan !== previous.plan) onPlan(state.plan);
  });
}

export function subscribeToGuestSessions(onSessions: (sessions: Session[]) => void): () => void {
  onSessions(useGuestStore.getState().sessions);
  return useGuestStore.subscribe((state, previous) => {
    if (state.sessions !== previous.sessions) onSessions(state.sessions);
  });
}

/** Creates the guest profile with no XP yet. Any valid username works: nobody else shares this phone's names. */
export function createGuestProfile(input: {
  username: string;
  sex: UserProfile['sex'];
  birthday: Date;
}): void {
  const values = profileSetupSchema.omit({ acceptedTerms: true }).parse({
    ...input,
    username: normalizeUsername(input.username),
  });
  useGuestStore.getState().setProfile({
    username: values.username,
    sex: values.sex,
    birthday: values.birthday.toISOString(),
    createdAt: Date.now(),
    xp: 0,
    level: 1,
    streak: { current: 0, best: 0, lastWorkoutDate: null },
    totals: { workouts: 0, sets: 0, volume: 0, seconds: 0 },
    achievements: {},
    coins: 0,
    lastRewardDay: 0,
    pet: null,
    settings: {
      theme: 'system',
      notifications: false,
      reminderTime: '18:00',
      restSeconds: DEFAULT_REST_SECONDS,
    },
  });
}

/** Returns true when the username changed. */
export function updateGuestProfile(input: ProfileEditValues): boolean {
  const values = profileEditSchema.parse({ ...input, username: normalizeUsername(input.username) });
  const { profile, patchProfile } = useGuestStore.getState();
  const renamed = profile ? profile.username !== values.username : false;
  patchProfile({
    username: values.username,
    sex: values.sex,
    birthday: values.birthday.toISOString(),
  });
  return renamed;
}

export function updateGuestSettings(patch: SettingsPatch): void {
  const parsed = settingsPatchSchema.parse(patch);
  const { profile, patchProfile } = useGuestStore.getState();
  if (!profile || Object.keys(parsed).length === 0) return;
  patchProfile({ settings: { ...profile.settings, ...parsed } });
}

export function saveGuestPlanDay(day: DayKey, value: PlanDay): void {
  useGuestStore.getState().setPlanDay(day, value);
}

export function deleteGuestPlanDay(day: DayKey): void {
  useGuestStore.getState().setPlanDay(day, null);
}

/**
 * Stores a finished workout and applies its reward in one step. Saving the same workout
 * twice changes nothing, so a retry never counts the XP again.
 */
export function saveGuestSession(
  active: ActiveSession,
  xpEarned: number,
  patch: ProfilePatch | undefined,
  finishedAt: number | undefined,
): Session | null {
  const content = buildSessionContent(active, xpEarned);
  if (!content) return null;
  const store = useGuestStore.getState();
  const existing = store.sessions.find((s) => s.id === active.id);
  if (existing) return existing;
  const session: Session = {
    ...content,
    id: active.id,
    startedAt: active.startedAt,
    endedAt: Math.max(finishedAt ?? Date.now(), active.startedAt),
  };
  store.addSession(session);
  if (patch) store.patchProfile(patch);
  return session;
}

export function deleteGuestSession(id: string): void {
  useGuestStore.getState().removeSession(id);
}

// ---- Plan backups ------------------------------------------------------------------

export function latestGuestBackup(): GuestBackup | null {
  return useGuestStore.getState().backups[0] ?? null;
}

/** Replaces the plan, keeping the old one as a backup unless it was empty (see `backup`). */
export function applyGuestWeek(
  week: WeekPlan,
  backup: { source: string; days: WeekPlan } | null,
): void {
  const store = useGuestStore.getState();
  if (backup) {
    const entry: GuestBackup = {
      id: newId(),
      source: backup.source,
      createdAt: Date.now(),
      days: backup.days,
    };
    store.setBackups([entry, ...store.backups].slice(0, PLAN_BACKUPS_KEPT));
  }
  store.setPlan(week);
}

/** Puts the latest backup back as the plan and uses it up. Null when there is none. */
export function restoreGuestBackup(): GuestBackup | null {
  const store = useGuestStore.getState();
  const [latest, ...rest] = store.backups;
  if (!latest) return null;
  store.setPlan(latest.days);
  store.setBackups(rest);
  return latest;
}

/** Wipes the guest account, its unsent workouts and its picture from this phone. */
export function eraseGuestData(): void {
  useAvatarStore.getState().remove(GUEST_UID);
  useOnboardingStore.getState().remove(GUEST_UID);
  useGuestStore.getState().erase();
}

// ---- Pip and quest rewards -----------------------------------------------------------

/** Changes the guest's coins or Pip. */
export function patchGuestProfile(patch: Partial<Pick<GuestProfile, 'coins' | 'pet'>>): void {
  useGuestStore.getState().patchProfile(patch);
}

/** Collects a quest reward: the claim and the coins are written together, once. */
export function claimGuestQuest(id: string, amount: number, coins: number): void {
  const store = useGuestStore.getState();
  if (id in store.claims) return;
  store.addClaim(id, amount);
  store.patchProfile({ coins });
}

export function subscribeToGuestClaims(
  onClaims: (claimed: Record<string, number>) => void,
): () => void {
  onClaims(useGuestStore.getState().claims);
  return useGuestStore.subscribe((state, previous) => {
    if (state.claims !== previous.claims) onClaims(state.claims);
  });
}
