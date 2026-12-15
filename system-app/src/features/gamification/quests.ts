import type { WeekPlan } from '@/features/plan/anatomy';
import type { Session } from '@/features/sessions/logic';
import { sessionToday, sessionsInWeek, weekStats } from '@/features/sessions/stats';
import { dayKeyFromDate } from '@/lib/dates';
import { MUSCLES, MUSCLE_GROUPS, type MuscleGroup } from '@/lib/muscles';

/**
 * Quests are goals worked out from the plan and this week's workouts. They
 * only show progress: the XP comes from the workouts themselves.
 */

export interface Quest {
  id: string;
  title: string;
  detail: string;
  progress: number;
  goal: number;
  done: boolean;
}

const exerciseCount = (n: number) => `${n} ${n === 1 ? 'exercise' : 'exercises'}`;

const quest = (
  id: string,
  title: string,
  detail: string,
  progress: number,
  goal: number,
): Quest => ({
  id,
  title,
  detail,
  progress: Math.min(progress, goal),
  goal,
  done: progress >= goal,
});

/**
 * Today's quest. A planned training day asks for that workout; with no plan at
 * all it asks for any workout. Rest days and unplanned days have none.
 */
export function dailyQuest(plan: WeekPlan, sessions: readonly Session[], now: Date): Quest | null {
  const today = plan[dayKeyFromDate(now)];
  const trained = sessionToday(sessions, now) !== undefined;

  if (today && !today.restDay) {
    return quest(
      'daily-workout',
      "Complete today's workout",
      `${today.title} · ${exerciseCount(today.exercises.length)}`,
      trained ? 1 : 0,
      1,
    );
  }
  const planEmpty = Object.values(plan).every((day) => day === null);
  if (planEmpty)
    return quest('daily-any', 'Log a workout today', 'Any workout counts.', trained ? 1 : 0, 1);
  return null;
}

export const WEEKLY_SET_GOAL = 40;

const GROUP_LABEL = Object.fromEntries(MUSCLE_GROUPS.map((g) => [g.id, g.label])) as Record<
  MuscleGroup,
  string
>;

/** Muscle groups worked as a primary target in this week's workouts. */
export function trainedGroups(sessions: readonly Session[], now: Date): Set<MuscleGroup> {
  const groups = new Set<MuscleGroup>();
  for (const session of sessionsInWeek(sessions, now)) {
    for (const exercise of session.exercises) {
      for (const muscle of exercise.primaryMuscles) groups.add(MUSCLES[muscle].group);
    }
  }
  return groups;
}

export function weeklyQuests(plan: WeekPlan, sessions: readonly Session[], now: Date): Quest[] {
  const stats = weekStats(sessions, plan, now);
  const groups = trainedGroups(sessions, now);
  const missing = MUSCLE_GROUPS.filter((g) => !groups.has(g.id)).map((g) => GROUP_LABEL[g.id]);

  const quests: Quest[] = [
    quest(
      'weekly-groups',
      'Train every muscle group',
      missing.length === 0 ? 'Every group trained.' : `Still to hit: ${missing.join(', ')}.`,
      groups.size,
      MUSCLE_GROUPS.length,
    ),
  ];
  if (stats.planned > 0) {
    quests.push(
      quest(
        'weekly-planned',
        'Finish every planned workout',
        `${stats.workouts} of ${stats.planned} done this week.`,
        stats.workouts,
        stats.planned,
      ),
    );
  }
  quests.push(
    quest(
      'weekly-sets',
      `Complete ${WEEKLY_SET_GOAL} sets`,
      `${stats.sets} sets this week.`,
      stats.sets,
      WEEKLY_SET_GOAL,
    ),
  );
  return quests;
}
