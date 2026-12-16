import { Stack, useLocalSearchParams } from 'expo-router';

import { Screen, Text } from '@/components/ui';
import { DayEditor } from '@/features/plan/components/DayEditor';
import { DAY_LABELS, isDayKey } from '@/lib/dates';
import { SPLIT_EDIT_HREF } from '@/lib/routes';
import { useGoBack } from '@/lib/useGoBack';
import { useSplitDraft } from '@/store/splitDraft';

/** One day of the split being edited. Changes go to the draft, not to Firestore. */
export default function EditSplitDayScreen() {
  const { day } = useLocalSearchParams<{ day: string }>();
  const goBack = useGoBack(SPLIT_EDIT_HREF);
  const existing = useSplitDraft((s) => (isDayKey(day) ? (s.days[day] ?? null) : null));
  const setDay = useSplitDraft((s) => s.setDay);

  if (!isDayKey(day)) {
    return (
      <Screen>
        <Text variant="title">Unknown day</Text>
      </Screen>
    );
  }

  const long = DAY_LABELS[day].long;
  return (
    <>
      <Stack.Screen options={{ title: long }} />
      <DayEditor
        dayLabel={long}
        existing={existing}
        saveLabel="Done"
        deleteLabel="Remove this day"
        deleteMessage="This takes the day out of the split."
        errorTitle="Could not save day"
        onSubmit={async (value) => {
          setDay(day, value);
          goBack();
        }}
        onDelete={async () => {
          setDay(day, null);
          goBack();
        }}
      />
    </>
  );
}
