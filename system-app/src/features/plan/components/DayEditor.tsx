import { zodResolver } from '@hookform/resolvers/zod';
import { useState, type ComponentProps } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { Platform, StyleSheet, Switch, View } from 'react-native';
import { Gesture } from 'react-native-gesture-handler';
import ReorderableList, {
  NestedReorderableList,
  ScrollViewContainer,
  reorderItems,
} from 'react-native-reorderable-list';

import { Button, ConfirmDialog, Input, Screen, Text } from '@/components/ui';
import { authErrorMessage } from '@/features/auth/errors';
import { ExerciseEditorModal } from '@/features/plan/components/ExerciseEditorModal';
import { ExercisePickerModal } from '@/features/plan/components/ExercisePickerModal';
import { ExerciseRow } from '@/features/plan/components/ExerciseRow';
import { blankExercise, exerciseFromLibrary, moveItem } from '@/features/plan/exercises';
import {
  DAY_TITLE_MAX,
  MAX_EXERCISES_PER_DAY,
  planDayHeaderSchema,
  planDaySchema,
  type PlanDay,
  type PlanDayHeaderValues,
  type PlanExercise,
} from '@/lib/schemas';
import { showError } from '@/lib/toast';
import { radius, spacing, useTheme } from '@/theme';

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

export interface DayEditorProps {
  /** Shown in the delete confirmation, e.g. "Monday". */
  dayLabel: string;
  existing: PlanDay | null;
  /** Called with a validated day. Throw to keep the editor open (the error is toasted). */
  onSubmit: (day: PlanDay) => Promise<void>;
  /** When given, a delete button is shown. Throw to keep the editor open. */
  onDelete?: () => Promise<void>;
  saveLabel?: string;
  deleteLabel?: string;
  deleteMessage?: string;
  /** Title for error toasts, e.g. "Could not save plan". */
  errorTitle?: string;
}

/** Exercises drawn at first, and added each time the list is scrolled to its end. */
const INITIAL_EXERCISES = 5;
const EXERCISES_PER_BATCH = 5;
/** Height of the box the exercises scroll in: about four rows. */
const EXERCISE_BOX_HEIGHT = 440;
/** About how tall one exercise row is, to size the box for a short list. */
const EXERCISE_ROW_HEIGHT = 126;

type Editing = { exercise: PlanExercise; isNew: boolean };

export function DayEditor({
  dayLabel,
  existing,
  onSubmit,
  onDelete,
  saveLabel = 'Save day',
  deleteLabel = 'Delete this day',
  deleteMessage = 'This removes the plan for this day. Your logged sessions are not affected.',
  errorTitle = 'Could not save plan',
}: DayEditorProps) {
  const { colors } = useTheme();

  const [exercises, setExercises] = useState<PlanExercise[]>(existing?.exercises ?? []);
  // Only the first few exercises are drawn; the rest load as the list is scrolled.
  const [shown, setShown] = useState(INITIAL_EXERCISES);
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
    // Show what was just added, even when the list has not been scrolled that far.
    setShown(exercises.length + added.length);
    setListError(null);
  };

  // Hugs a short list, and stops growing at about four rows: longer days scroll inside the box.
  const boxHeight = Math.min(
    EXERCISE_BOX_HEIGHT,
    Math.max(1, Math.min(shown, exercises.length)) * EXERCISE_ROW_HEIGHT + spacing.lg,
  );

  const onSave = handleSubmit(async (values) => {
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
      await onSubmit(result.data);
    } catch (error) {
      showError(errorTitle, authErrorMessage(error));
    }
  });

  const confirmDeleteDay = async () => {
    if (!onDelete) return;
    setDeleting(true);
    try {
      await onDelete();
    } catch (error) {
      showError('Could not delete', authErrorMessage(error));
      setDeleting(false);
      setConfirmDelete(false);
    }
  };

  return (
    <Screen scroll={false}>
      <ScrollViewContainer
        style={styles.flex}
        contentContainerStyle={styles.pageContent}
        keyboardShouldPersistTaps="handled"
      >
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
                  trackColor={{ true: colors.primary, false: colors.borderStrong }}
                />
              </View>
            )}
          />
        </View>

        {!restDay ? (
          <View style={styles.listSection}>
            <Text variant="heading" accessibilityRole="header">
              Exercises ({exercises.length})
            </Text>
            <View style={[styles.listBox, { borderColor: colors.border, height: boxHeight }]}>
              <NestedReorderableList
                scrollable
                nestedScrollEnabled
                panGesture={listPanGesture}
                data={exercises.slice(0, shown)}
                onEndReached={() =>
                  setShown((count) => Math.min(count + EXERCISES_PER_BATCH, exercises.length))
                }
                onEndReachedThreshold={0.15}
                keyExtractor={(item) => item.id}
                onReorder={({ from, to }) =>
                  setExercises((current) => reorderItems(current, from, to))
                }
                renderItem={({ item, index }) => (
                  <ExerciseRow
                    exercise={item}
                    index={index}
                    count={exercises.length}
                    onEdit={() => setEditing({ exercise: item, isNew: false })}
                    onRemove={() =>
                      setExercises((current) => current.filter((x) => x.id !== item.id))
                    }
                    onMove={(to) => setExercises((current) => moveItem(current, index, to))}
                  />
                )}
                contentContainerStyle={styles.listContent}
                ListEmptyComponent={
                  <Text color="textSecondary" style={styles.empty}>
                    No exercises yet. Add one to build this day.
                  </Text>
                }
              />
            </View>
          </View>
        ) : null}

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
          <Button title={saveLabel} onPress={() => void onSave()} loading={isSubmitting} />
          {existing && onDelete ? (
            <Button
              title={deleteLabel}
              variant="danger"
              onPress={() => setConfirmDelete(true)}
              disabled={isSubmitting}
            />
          ) : null}
        </View>
      </ScrollViewContainer>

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
        title={`Delete ${dayLabel}?`}
        message={deleteMessage}
        confirmLabel="Delete"
        destructive
        loading={deleting}
        onConfirm={() => void confirmDeleteDay()}
        onCancel={() => setConfirmDelete(false)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pageContent: { gap: spacing.xl, paddingBottom: spacing.xxl },
  header: { gap: spacing.lg },
  /** The exercises scroll inside this box, so a long day does not make the page long. */
  listSection: { gap: spacing.md },
  listBox: { borderWidth: 1, borderRadius: radius.md, padding: spacing.sm },
  listContent: { flexGrow: 1 },
  empty: { padding: spacing.md },
  footer: { gap: spacing.md },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  switchText: { flex: 1 },
});
