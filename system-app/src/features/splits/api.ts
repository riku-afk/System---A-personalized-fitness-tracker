import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { z } from 'zod';

import type { WeekPlan } from '@/features/plan/anatomy';
import { isGuestUid } from '@/features/guest/guestUser';
import { applyGuestWeek, latestGuestBackup, restoreGuestBackup } from '@/features/guest/localApi';
import { planDayData, planDocRef } from '@/features/plan/api';
import {
  applyVote,
  backupContentFromPlan,
  planIsEmpty,
  shouldHide,
  type Split,
  type SplitSort,
  type VoteMap,
  type VoteValue,
} from '@/features/splits/logic';
import { DAY_KEYS, type DayKey } from '@/lib/dates';
import { deleteAllDocs } from '@/lib/deleteAll';
import { db } from '@/lib/firebase';
import { newId } from '@/lib/ids';
import {
  planBackupContentSchema,
  PLAN_BACKUPS_KEPT,
  reportSchema,
  splitContentSchema,
  splitDaysSchema,
  type PlanDay,
  type ReportValues,
  type SplitContent,
} from '@/lib/schemas';

/** `splits/{id}` and its `votes` / `reports` subcollections, plus `users/{uid}/planBackups`. */

/** How many splits one community list loads. */
export const COMMUNITY_PAGE_SIZE = 30;

export type SplitErrorCode = 'split-gone' | 'already-reported' | 'no-backup' | 'invalid-split';

export class SplitError extends Error {
  readonly code: SplitErrorCode;

  constructor(code: SplitErrorCode) {
    super(code);
    this.name = 'SplitError';
    this.code = code;
  }
}

const splitsCollection = () => collection(db, 'splits');
const splitRef = (id: string) => doc(db, 'splits', id);
const voteRef = (id: string, uid: string) => doc(db, 'splits', id, 'votes', uid);
const reportRef = (id: string, uid: string) => doc(db, 'splits', id, 'reports', uid);
const backupsCollection = (uid: string) => collection(db, 'users', uid, 'planBackups');

// ---- Reading splits ------------------------------------------------------------

const splitMetaSchema = z.object({
  authorUid: z.string().min(1),
  authorUsername: z.string().min(1),
  hidden: z.boolean(),
  upvotes: z.number().int().min(0),
  downvotes: z.number().int().min(0),
  score: z.number().int(),
  reportCount: z.number().int().min(0),
});

/** Parses a stored split. Returns null for anything that no longer matches the schema. */
export function parseSplit(id: string, data: unknown): Split | null {
  const content = splitContentSchema.safeParse(data);
  const meta = splitMetaSchema.safeParse(data);
  if (!content.success || !meta.success) return null;
  const createdAt = (data as { createdAt?: unknown }).createdAt;
  return {
    id,
    ...content.data,
    ...meta.data,
    createdAt: createdAt instanceof Timestamp ? createdAt.toDate() : null,
  };
}

function parseSplits(docs: { id: string; data: () => unknown }[]): Split[] {
  const splits: Split[] = [];
  for (const document of docs) {
    const split = parseSplit(document.id, document.data());
    if (split) splits.push(split);
  }
  return splits;
}

/** Public, not-hidden splits. Needs the composite indexes in firestore.indexes.json. */
export async function fetchCommunitySplits(sort: SplitSort): Promise<Split[]> {
  const result = await getDocs(
    query(
      splitsCollection(),
      where('visibility', '==', 'public'),
      where('hidden', '==', false),
      orderBy(sort === 'top' ? 'score' : 'createdAt', 'desc'),
      limit(COMMUNITY_PAGE_SIZE),
    ),
  );
  return parseSplits(result.docs);
}

/** The signed-in user's own splits, public and private. Sorted by the caller. */
export async function fetchMySplits(uid: string): Promise<Split[]> {
  const result = await getDocs(query(splitsCollection(), where('authorUid', '==', uid)));
  return parseSplits(result.docs);
}

export async function fetchSplit(id: string): Promise<Split | null> {
  const snapshot = await getDoc(splitRef(id));
  return snapshot.exists() ? parseSplit(snapshot.id, snapshot.data()) : null;
}

// ---- Writing splits -------------------------------------------------------------

export interface SplitAuthor {
  uid: string;
  username: string;
}

/** Validates, then publishes. Returns the new split's id. */
export async function createSplit(author: SplitAuthor, input: SplitContent): Promise<string> {
  const content = splitContentSchema.parse(input);
  const id = newId();
  await setDoc(splitRef(id), {
    ...content,
    days: cleanDays(content.days),
    hidden: false,
    authorUid: author.uid,
    authorUsername: author.username,
    upvotes: 0,
    downvotes: 0,
    score: 0,
    reportCount: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return id;
}

export async function updateSplit(id: string, input: SplitContent): Promise<void> {
  const content = splitContentSchema.parse(input);
  await updateDoc(splitRef(id), {
    ...content,
    days: cleanDays(content.days),
    updatedAt: serverTimestamp(),
  });
}

export async function deleteSplit(id: string): Promise<void> {
  await deleteDoc(splitRef(id));
}

/** Reassigns exercise `order` from list position so a split's days are always tidy. */
function cleanDays(days: SplitContent['days']): SplitContent['days'] {
  const clean: SplitContent['days'] = {};
  for (const key of DAY_KEYS) {
    const day = days[key];
    if (day) clean[key] = planDayData(day);
  }
  return splitDaysSchema.parse(clean);
}

// ---- Votes -----------------------------------------------------------------------

function readVote(data: unknown): VoteValue {
  const value = (data as { value?: unknown } | undefined)?.value;
  return value === 1 || value === -1 ? value : 0;
}

/** The user's votes on the given splits, one read per split. */
export async function fetchVotes(uid: string, ids: readonly string[]): Promise<VoteMap> {
  const entries = await Promise.all(
    ids.map(async (id) => [id, readVote((await getDoc(voteRef(id, uid))).data())] as const),
  );
  const votes: VoteMap = {};
  for (const [id, value] of entries) if (value !== 0) votes[id] = value;
  return votes;
}

export interface VoteResult {
  vote: VoteValue;
  upvotes: number;
  downvotes: number;
  score: number;
}

/**
 * Sets the user's vote and moves the counters by the difference, in one transaction.
 * Pass the same value the user already has and nothing is written.
 */
export async function castVote(splitId: string, uid: string, next: VoteValue): Promise<VoteResult> {
  return runTransaction(db, async (tx) => {
    const splitSnap = await tx.get(splitRef(splitId));
    if (!splitSnap.exists()) throw new SplitError('split-gone');
    const voteSnap = await tx.get(voteRef(splitId, uid));
    const current = readVote(voteSnap.data());

    const meta = splitMetaSchema.pick({ upvotes: true, downvotes: true }).parse(splitSnap.data());
    const counts = { ...meta, score: meta.upvotes - meta.downvotes };
    if (current === next) return { vote: next, ...counts };

    const updated = applyVote(counts, current, next);
    if (next === 0) tx.delete(voteRef(splitId, uid));
    else tx.set(voteRef(splitId, uid), { value: next });
    tx.update(splitRef(splitId), updated);
    return { vote: next, ...updated };
  });
}

// ---- Reports ---------------------------------------------------------------------

/** Files one report per user. The split hides itself once enough users report it. */
export async function reportSplit(
  splitId: string,
  uid: string,
  input: ReportValues,
): Promise<{ hidden: boolean }> {
  const { reason, details } = reportSchema.parse(input);
  return runTransaction(db, async (tx) => {
    const splitSnap = await tx.get(splitRef(splitId));
    if (!splitSnap.exists()) throw new SplitError('split-gone');
    if ((await tx.get(reportRef(splitId, uid))).exists()) throw new SplitError('already-reported');

    const { reportCount } = splitMetaSchema.pick({ reportCount: true }).parse(splitSnap.data());
    const next = reportCount + 1;
    const hidden = shouldHide(next);
    tx.set(reportRef(splitId, uid), {
      reason,
      ...(details ? { details } : {}),
      createdAt: serverTimestamp(),
    });
    tx.update(splitRef(splitId), { reportCount: next, hidden });
    return { hidden };
  });
}

// ---- Applying a split to the plan, and restoring --------------------------------

export interface PlanBackup {
  id: string;
  source: string;
  createdAt: Date | null;
  days: Record<DayKey, PlanDay | null>;
}

function parseBackup(id: string, data: unknown): PlanBackup | null {
  const content = planBackupContentSchema.safeParse(data);
  if (!content.success) return null;
  const createdAt = (data as { createdAt?: unknown }).createdAt;
  return {
    id,
    ...content.data,
    createdAt: createdAt instanceof Timestamp ? createdAt.toDate() : null,
  };
}

/** The most recent plan backup, or null. */
export async function fetchLatestBackup(uid: string): Promise<PlanBackup | null> {
  if (isGuestUid(uid)) {
    const latest = latestGuestBackup();
    return latest ? { ...latest, createdAt: new Date(latest.createdAt) } : null;
  }
  const result = await getDocs(
    query(backupsCollection(uid), orderBy('createdAt', 'desc'), limit(1)),
  );
  const first = result.docs[0];
  return first ? parseBackup(first.id, first.data()) : null;
}

/**
 * Replaces the whole weekly plan with `week` in one batch. The current plan is
 * saved as a backup first (unless it is empty), and older backups are pruned
 * so only the last few are kept.
 */
export async function applyWeekToPlan(
  uid: string,
  week: Record<DayKey, PlanDay | null>,
  current: WeekPlan,
  source: string,
): Promise<void> {
  if (isGuestUid(uid)) {
    const checked = {} as WeekPlan;
    for (const key of DAY_KEYS) checked[key] = week[key] ? planDayData(week[key]) : null;
    const backup = planIsEmpty(current)
      ? null
      : planBackupContentSchema.parse(backupContentFromPlan(current, source.slice(0, 60)));
    applyGuestWeek(checked, backup);
    return;
  }
  const batch = writeBatch(db);

  if (!planIsEmpty(current)) {
    const content = planBackupContentSchema.parse(
      backupContentFromPlan(current, source.slice(0, 60)),
    );
    // Room for the new backup: keep the newest (KEPT - 1) existing ones.
    const existing = await getDocs(
      query(backupsCollection(uid), orderBy('createdAt', 'desc'), limit(PLAN_BACKUPS_KEPT + 5)),
    );
    existing.docs.slice(PLAN_BACKUPS_KEPT - 1).forEach((old) => batch.delete(old.ref));
    batch.set(doc(backupsCollection(uid), newId()), { ...content, createdAt: serverTimestamp() });
  }

  writeWeek(batch, uid, week);
  await batch.commit();
}

/** Puts the latest backup back as the plan and uses it up. */
export async function restoreLatestBackup(uid: string): Promise<PlanBackup> {
  if (isGuestUid(uid)) {
    const restored = restoreGuestBackup();
    if (!restored) throw new SplitError('no-backup');
    return { ...restored, createdAt: new Date(restored.createdAt) };
  }
  const backup = await fetchLatestBackup(uid);
  if (!backup) throw new SplitError('no-backup');
  const batch = writeBatch(db);
  writeWeek(batch, uid, backup.days);
  batch.delete(doc(backupsCollection(uid), backup.id));
  await batch.commit();
  return backup;
}

function writeWeek(
  batch: ReturnType<typeof writeBatch>,
  uid: string,
  week: Record<DayKey, PlanDay | null>,
): void {
  for (const key of DAY_KEYS) {
    const day = week[key];
    if (day) batch.set(planDocRef(uid, key), { ...planDayData(day), updatedAt: serverTimestamp() });
    else batch.delete(planDocRef(uid, key));
  }
}

// ---- Account changes -------------------------------------------------------------

/** Removes every split the user published or kept private. Votes and reports on them are left behind. */
export async function deleteMySplits(uid: string): Promise<void> {
  await deleteAllDocs(query(splitsCollection(), where('authorUid', '==', uid)));
}

/** After a rename: shows the new username on the user's splits. */
export async function renameAuthorOnSplits(uid: string, username: string): Promise<void> {
  const mine = await getDocs(query(splitsCollection(), where('authorUid', '==', uid)));
  for (let i = 0; i < mine.docs.length; i += 400) {
    const batch = writeBatch(db);
    for (const document of mine.docs.slice(i, i + 400)) {
      batch.update(document.ref, { authorUsername: username, updatedAt: serverTimestamp() });
    }
    await batch.commit();
  }
}
