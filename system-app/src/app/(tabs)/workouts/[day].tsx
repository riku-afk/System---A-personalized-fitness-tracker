import { Stack, useLocalSearchParams } from 'expo-router';

import { LoadingCard, Screen, Text } from '@/components/ui';
import { deletePlanDay, savePlanDay } from '@/features/plan/api';
import { DayEditor } from '@/features/plan/components/DayEditor';
import { DAY_LABELS, isDayKey } from '@/lib/dates';
import { WORKOUTS_HREF } from '@/lib/routes';
import { useGoBack } from '@/lib/useGoBack';
import { showSuccess } from '@/lib/toast';
import { useAuthStore } from '@/store/auth';
import { usePlanStore } from '@/store/plan';

export default function EditDayScreen() {
  const { day } = useLocalSearchParams<{ day: string }>();
  const goBack = useGoBack(WORKOUTS_HREF);
  const uid = useAuthStore((s) => s.user?.uid);
  const loaded = usePlanStore((s) => s.loaded);
  const existing = usePlanStore((s) => (isDayKey(day) ? s.plan[day] : null));

  if (!isDayKey(day)) {
    return (
      <Screen>
        <Text variant="title">Unknown day</Text>
      </Screen>
    );
  }
  if (!loaded) {
    return (
      <Screen>
        <LoadingCard label="Loading your plan" lines={4} />
      </Screen>
    );
  }

  const long = DAY_LABELS[day].long;
  // Mounted only once the plan has loaded, so the form starts from the saved day.
  return (
    <>
      <Stack.Screen options={{ title: long }} />
      <DayEditor
        dayLabel={long}
        existing={existing}
        onSubmit={async (value) => {
          if (!uid) return;
          await savePlanDay(uid, day, value);
          showSuccess('Plan saved', `${long} is up to date.`);
          goBack();
        }}
        onPersist={async (value) => {
          if (!uid) return;
          await savePlanDay(uid, day, value);
          showSuccess('Saved', `${long} is up to date.`);
        }}
        onDelete={async () => {
          if (!uid) return;
          await deletePlanDay(uid, day);
          showSuccess('Day cleared', `${long} no longer has a plan.`);
          goBack();
        }}
      />
    </>
  );
}
