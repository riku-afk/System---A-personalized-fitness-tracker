import type { WeekPlan } from '@/features/plan/anatomy';
import { DAY_KEYS, type DayKey } from '@/lib/dates';
import { newId } from '@/lib/ids';
import { MUSCLES, MUSCLE_GROUPS, type MuscleGroup } from '@/lib/muscles';
import {
  REPORT_HIDE_THRESHOLD,
  type PlanBackupContent,
  type PlanDay,
  type SplitDays,
  type SplitVisibility,
} from '@/lib/schemas';

/** A community or personal split as read from `splits/{id}`. */
export interface Split {
  id: string;
  name: string;
  description: string;
  visibility: SplitVisibility;
  hidden: boolean;
  authorUid: string;
  authorUsername: string;
  days: SplitDays;
  upvotes: number;
  downvotes: number;
  score: number;
  reportCount: number;
  createdAt: Date | null;
}

export type VoteValue = -1 | 0 | 1;
/** splitId -> the signed-in user's vote. Missing means no vote. */
export type VoteMap = Record<string, 1 | -1>;

export type SplitSort = 'top' | 'new';

// ---- Plan <-> split conversion -------------------------------------------

/** A day copied with new exercise ids, so two plans never share ids. */
export function cloneDay(day: PlanDay): PlanDay {
  return {
    ...day,
    exercises: day.exercises.map((exercise, order) => ({ ...exercise, id: newId(), order })),
  };
}

/** The current plan as split days (unplanned days are left out). */
export function daysFromPlan(plan: WeekPlan): SplitDays {
  const days: SplitDays = {};
  for (const key of DAY_KEYS) {
    const day = plan[key];
    if (day) days[key] = cloneDay(day);
  }
  return days;
}

/** The week a split produces: every day, with null where the split has none. */
export function weekFromSplitDays(days: SplitDays): Record<DayKey, PlanDay | null> {
  const week = {} as Record<DayKey, PlanDay | null>;
  for (const key of DAY_KEYS) {
    const day = days[key];
    week[key] = day ? cloneDay(day) : null;
  }
  return week;
}

export function planIsEmpty(plan: WeekPlan): boolean {
  return DAY_KEYS.every((key) => plan[key] === null);
}

export function backupContentFromPlan(plan: WeekPlan, source: string): PlanBackupContent {
  const days = {} as PlanBackupContent['days'];
  for (const key of DAY_KEYS) days[key] = plan[key];
  return { source, days };
}

// ---- Summaries -------------------------------------------------------------

export interface SplitSummary {
  trainingDays: number;
  exercises: number;
  groups: MuscleGroup[];
}

export function summarizeSplit(days: SplitDays): SplitSummary {
  let trainingDays = 0;
  let exercises = 0;
  const seen = new Set<MuscleGroup>();
  for (const key of DAY_KEYS) {
    const day = days[key];
    if (!day || day.restDay) continue;
    trainingDays += 1;
    exercises += day.exercises.length;
    for (const exercise of day.exercises) {
      for (const muscle of exercise.primaryMuscles) seen.add(MUSCLES[muscle].group);
    }
  }
  return {
    trainingDays,
    exercises,
    groups: MUSCLE_GROUPS.map((g) => g.id).filter((g) => seen.has(g)),
  };
}

/** "4 days · 24 exercises" */
export function formatSummary(summary: Pick<SplitSummary, 'trainingDays' | 'exercises'>): string {
  const days = `${summary.trainingDays} ${summary.trainingDays === 1 ? 'day' : 'days'}`;
  const exercises = `${summary.exercises} ${summary.exercises === 1 ? 'exercise' : 'exercises'}`;
  return `${days} · ${exercises}`;
}

// ---- Voting ----------------------------------------------------------------

/** Pressing the same arrow again clears the vote. */
export function nextVote(current: VoteValue, pressed: 1 | -1): VoteValue {
  return current === pressed ? 0 : pressed;
}

export interface VoteCounts {
  upvotes: number;
  downvotes: number;
  score: number;
}

/** Applies a vote change to the stored counts. Counts never go below zero. */
export function applyVote(counts: VoteCounts, from: VoteValue, to: VoteValue): VoteCounts {
  let { upvotes, downvotes } = counts;
  if (from === 1) upvotes -= 1;
  if (from === -1) downvotes -= 1;
  if (to === 1) upvotes += 1;
  if (to === -1) downvotes += 1;
  upvotes = Math.max(0, upvotes);
  downvotes = Math.max(0, downvotes);
  return { upvotes, downvotes, score: upvotes - downvotes };
}

export function voteOf(votes: VoteMap, splitId: string): VoteValue {
  return votes[splitId] ?? 0;
}

// ---- Moderation ----------------------------------------------------------

export function shouldHide(reportCount: number): boolean {
  return reportCount >= REPORT_HIDE_THRESHOLD;
}

/** Whether `uid` may see this split: authors always, everyone else only if public and not hidden. */
export function canView(split: Pick<Split, 'visibility' | 'hidden' | 'authorUid'>, uid?: string) {
  return split.authorUid === uid || (split.visibility === 'public' && !split.hidden);
}

// ---- Sorting ---------------------------------------------------------------

export function sortSplits(splits: readonly Split[], sort: SplitSort): Split[] {
  const time = (s: Split) => s.createdAt?.getTime() ?? Number.MAX_SAFE_INTEGER;
  return [...splits].sort((a, b) =>
    sort === 'top' ? b.score - a.score || time(b) - time(a) : time(b) - time(a),
  );
}

// ---- In use ----------------------------------------------------------------

/**
 * True when the weekly plan is this split: the same training and rest days, with the same titles
 * and the same exercises in the same order. Sets, reps and weights are left out, so tuning a
 * split to your own numbers does not make it stop being the one you follow. The app keeps no
 * record of which split was applied, so this is read from the plan itself.
 */
export function planMatchesSplit(plan: WeekPlan, days: SplitDays): boolean {
  let training = 0;
  for (const key of DAY_KEYS) {
    const mine = plan[key];
    const theirs = days[key];
    const mineRests = !mine || mine.restDay;
    const theirsRests = !theirs || theirs.restDay;
    if (mineRests !== theirsRests) return false;
    if (!mine || !theirs || mine.restDay) continue;
    training += 1;
    if (mine.title !== theirs.title) return false;
    if (mine.exercises.length !== theirs.exercises.length) return false;
    if (mine.exercises.some((e, i) => e.name !== theirs.exercises[i].name)) return false;
  }
  return training > 0;
}
