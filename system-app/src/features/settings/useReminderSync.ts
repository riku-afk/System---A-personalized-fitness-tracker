import { useEffect } from 'react';

import type { WeekPlan } from '@/features/plan/anatomy';
import { syncReminders } from '@/features/settings/notifications';
import { remindersForPlan } from '@/features/settings/reminders';

/**
 * Keeps the scheduled workout reminders in step with the plan and the user's
 * settings: one weekly reminder per planned training day, at the chosen time.
 * Waits for the plan to load so an empty initial plan cannot wipe them.
 */
export function useReminderSync(options: {
  enabled: boolean | undefined;
  time: string | undefined;
  plan: WeekPlan;
  planLoaded: boolean;
}): void {
  const { enabled, time, plan, planLoaded } = options;
  useEffect(() => {
    if (enabled === undefined || time === undefined || !planLoaded) return;
    void syncReminders(enabled ? remindersForPlan(plan, time) : null);
  }, [enabled, time, plan, planLoaded]);
}
