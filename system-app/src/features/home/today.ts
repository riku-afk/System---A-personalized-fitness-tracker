import type { WeekPlan } from '@/features/plan/anatomy';
import type { ActiveSession, Session } from '@/features/sessions/logic';
import type { DayKey } from '@/lib/dates';
import type { PlanDay } from '@/lib/schemas';

/** What the "Today" card shows. */
export type TodayState =
  | { kind: 'loading' }
  | { kind: 'active'; title: string }
  | { kind: 'done'; session: Session }
  | { kind: 'training'; day: PlanDay }
  | { kind: 'rest'; title: string }
  | { kind: 'unplanned' };

export interface TodayInput {
  planLoaded: boolean;
  plan: WeekPlan;
  today: DayKey;
  active: ActiveSession | null;
  /** A workout already finished today. */
  doneToday: Session | undefined;
}

/**
 * A workout in progress wins, then one already finished today, then the plan.
 * A training day with no exercises counts as unplanned.
 */
export function deriveToday({
  planLoaded,
  plan,
  today,
  active,
  doneToday,
}: TodayInput): TodayState {
  if (active) return { kind: 'active', title: active.title };
  if (doneToday) return { kind: 'done', session: doneToday };
  if (!planLoaded) return { kind: 'loading' };

  const day = plan[today];
  if (!day) return { kind: 'unplanned' };
  if (day.restDay) return { kind: 'rest', title: day.title };
  if (day.exercises.length === 0) return { kind: 'unplanned' };
  return { kind: 'training', day };
}

/** A rough length for a workout: about three minutes a set, including rest. */
export function estimatedMinutes(sets: number): number {
  return Math.max(5, Math.round(sets * 3));
}
