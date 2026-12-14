import { zodResolver } from '@hookform/resolvers/zod';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState, type ComponentProps } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { Platform, StyleSheet, Switch, View } from 'react-native';
import { Gesture } from 'react-native-gesture-handler';
import ReorderableList, { reorderItems } from 'react-native-reorderable-list';

import { Button, ConfirmDialog, Input, Screen, Text } from '@/components/ui';
import { authErrorMessage } from '@/features/auth/errors';
import { deletePlanDay, savePlanDay } from '@/features/plan/api';
import { ExerciseEditorModal } from '@/features/plan/components/ExerciseEditorModal';
import { ExercisePickerModal } from '@/features/plan/components/ExercisePickerModal';
import { ExerciseRow } from '@/features/plan/components/ExerciseRow';
import { blankExercise, exerciseFromLibrary, moveItem } from '@/features/plan/exercises';
import { DAY_LABELS, isDayKey, type DayKey } from '@/lib/dates';
import {
  DAY_TITLE_MAX,
  MAX_EXERCISES_PER_DAY,
  planDayHeaderSchema,
  planDaySchema,
  type PlanDay,
  type PlanDayHeaderValues,
  type PlanExercise,
} from '@/lib/schemas';
import { showError, showSuccess } from '@/lib/toast';
import { useAuthStore } from '@/store/auth';
import { usePlanStore } from '@/store/plan';
import { spacing, useTheme } from '@/theme';

type ListPanGesture = ComponentProps<typeof ReorderableList>['panGesture'];

/**
 * On web the reorder library's gesture handler marks the whole list `touch-action: none`,
 * which stops touch scrolling completely once the day has more exercises than fit on screen
 * (the mouse wheel still worked, so it was easy to miss). `pan-y` hands vertical swipes
 * back to the browser. Native platforms ignore `touchAction`, so they keep the default.
 *
 * The cast is needed because the library types `panGesture` against a different
 * Gesture Handler type than the `Gesture.Pan()` builder it calls at runtime. `config` is
 * the builder's own settings object, which is where Gesture Handler reads `touchAction`.
 */
const listPanGesture: ListPanGesture =
  Platform.OS === 'web'
    ? (() => {
        const pan = Gesture.Pan();
        (pan.config as { touchAction?: string }).touchAction = 'pan-y';
        return pan as unknown as ListPanGesture;
      })()
    : undefined;

export default function EditDayScreen() {
  const { day } = useLocalSearchParams<{ day: string }>();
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
        <Text color="textSecondary">Loading your plan...</Text>
      </Screen>
    );
  }
  // Mounted only once the plan has loaded, so the form starts from the saved day.
  return <DayEditor dayKey={day} existing={existing} />;
}

interface DayEditorProps {
  dayKey: DayKey;
  existing: PlanDay | null;
}

type Editing = { exercise: PlanExercise; isNew: boolean };

function DayEditor({ dayKey, existing }: DayEditorProps) {
  const router = useRouter();
  const { colors } = useTheme();
  const uid = useAuthStore((s) => s.user?.uid);
  const long = DAY_LABELS[dayKey].long;

  const [exercises, setExercises] = useState<PlanExercise[]>(existing?.exercises ?? []);
  const [listError, setListError] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const {
    control,
    handleSubmit,
    formState: { isSubmitting },
  } = useForm<PlanDayHeaderValues>({
    resolver: zodResolver(planDayHeaderSchema),
    defaultValues: { title: existing?.title ?? '', restDay: existing?.restDay ?? false },
  });
  const restDay = useWatch({ control, name: 'restDay' });

  const addExercises = (added: PlanExercise[]) => {
    setExercises((current) => [...current, ...added].slice(0, MAX_EXERCISES_PER_DAY));
    setListError(null);
  };

  const onSave = handleSubmit(async (values) => {
    if (!uid) return;
    const candidate = {
      title: values.restDay ? values.title.trim() || 'Rest day' : values.title,
      restDay: values.restDay,
      exercises: values.restDay ? [] : exercises,
    };
    const result = planDaySchema.safeParse(candidate);
    if (!result.success) {
      setListError(result.error.issues[0]?.message ?? 'Check this day and try again');
      return;
    }
    try {
      await savePlanDay(uid, dayKey, result.data);
      showSuccess('Plan saved', `${long} is up to date.`);
      router.back();
    } catch (error) {
      showError('Could not save plan', authErrorMessage(error));
    }
  });

  const onDelete = async () => {
    if (!uid) return;
    setDeleting(true);
    try {
      await deletePlanDay(uid, dayKey);
      showSuccess('Day cleared', `${long} no longer has a plan.`);
      router.back();
    } catch (error) {
      showError('Could not delete', authErrorMessage(error));
      setDeleting(false);
      setConfirmDelete(false);
    }
  };

  return (
    <Screen scroll={false}>
      <Stack.Screen options={{ title: long }} />

      <ReorderableList
        panGesture={listPanGesture}
        data={restDay ? [] : exercises}
        keyExtractor={(item) => item.id}
        onReorder={({ from, to }) => setExercises((current) => reorderItems(current, from, to))}
        renderItem={({ item, index }) => (
          <ExerciseRow
            exercise={item}
            index={index}
            count={exercises.length}
            onEdit={() => setEditing({ exercise: item, isNew: false })}
            onRemove={() => setExercises((current) => current.filter((x) => x.id !== item.id))}
            onMove={(to) => setExercises((current) => moveItem(current, index, to))}
          />
        )}
        contentContainerStyle={styles.listContent}
        ListHeaderComponent={
          <View style={styles.header}>
            <Controller
              control={control}
              name="title"
              render={({ field, fieldState }) => (
                <Input
                  label={restDay ? 'Title (optional)' : 'Day title'}
                  value={field.value}
                  onChangeText={field.onChange}
                  onBlur={field.onBlur}
                  error={fieldState.error?.message}
                  placeholder="e.g. Arms, Push, Legs"
                  maxLength={DAY_TITLE_MAX}
                />
              )}
            />
            <Controller
              control={control}
              name="restDay"
              render={({ field }) => (
                <View style={styles.switchRow}>
                  <View style={styles.switchText}>
                    <Text variant="label">Rest day</Text>
                    <Text variant="caption" color="textSecondary">
                      No exercises, recovery only.
                    </Text>
                  </View>
                  <Switch
                    accessibilityLabel="Rest day"
                    value={field.value}
                    onValueChange={field.onChange}
                    trackColor={{ true: colors.primary, false: colors.border }}
                  />
                </View>
              )}
            />
            {!restDay ? (
              <Text variant="heading" accessibilityRole="header">
                Exercises ({exercises.length})
              </Text>
            ) : null}
          </View>
        }
        ListEmptyComponent={
          restDay ? undefined : (
            <Text color="textSecondary">No exercises yet. Add one to build this day.</Text>
          )
        }
        ListFooterComponent={
          <View style={styles.footer}>
            {!restDay ? (
              <Button
                title="Add exercise"
                variant="secondary"
                disabled={exercises.length >= MAX_EXERCISES_PER_DAY}
                onPress={() => setPickerOpen(true)}
              />
            ) : null}
            {listError ? (
              <Text color="danger" accessibilityLiveRegion="polite">
                {listError}
              </Text>
            ) : null}
            <Button title="Save day" onPress={() => void onSave()} loading={isSubmitting} />
            {existing ? (
              <Button
                title="Delete this day"
                variant="danger"
                onPress={() => setConfirmDelete(true)}
                disabled={isSubmitting}
              />
            ) : null}
          </View>
        }
      />

      <ExercisePickerModal
        visible={pickerOpen}
        onClose={() => setPickerOpen(false)}
        limit={MAX_EXERCISES_PER_DAY - exercises.length}
        onAdd={(entries) => {
          setPickerOpen(false);
          addExercises(entries.map(exerciseFromLibrary));
        }}
        onCustom={() => {
          setPickerOpen(false);
          setEditing({ exercise: blankExercise(), isNew: true });
        }}
      />

      {editing ? (
        <ExerciseEditorModal
          key={editing.exercise.id}
          exercise={editing.exercise}
          isNew={editing.isNew}
          onClose={() => setEditing(null)}
          onSave={(saved) => {
            if (editing.isNew) addExercises([saved]);
            else setExercises((c) => c.map((x) => (x.id === saved.id ? saved : x)));
            setEditing(null);
          }}
        />
      ) : null}

      <ConfirmDialog
        visible={confirmDelete}
        title={`Delete ${long}?`}
        message="This removes the plan for this day. Your logged sessions are not affected."
        confirmLabel="Delete"
        destructive
        loading={deleting}
        onConfirm={() => void onDelete()}
        onCancel={() => setConfirmDelete(false)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  listContent: { paddingBottom: spacing.xxl },
  header: { gap: spacing.lg, paddingBottom: spacing.md },
  footer: { gap: spacing.md, paddingTop: spacing.md },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  switchText: { flex: 1 },
});
