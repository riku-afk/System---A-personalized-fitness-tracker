import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { useReorderableDrag } from 'react-native-reorderable-list';

import { Glyph, Text } from '@/components/ui';
import { formatMuscles, formatPrescription, parseNumberInput } from '@/features/plan/exercises';
import { MAX_REPS, MAX_SETS, MAX_WEIGHT_KG, type PlanExercise } from '@/lib/schemas';
import {
  compactTouchTarget,
  fontFamilies,
  minTouchTarget,
  radius,
  spacing,
  typography,
  useTheme,
} from '@/theme';
import { PressableScale } from '@/components/ui/PressableScale';

/** What the inline fields change. `targetWeight` is undefined for bodyweight work. */
export type ExercisePrescription = Pick<PlanExercise, 'sets' | 'reps' | 'targetWeight'>;

export interface ExerciseRowProps {
  exercise: PlanExercise;
  index: number;
  count: number;
  onEdit: () => void;
  onRemove: () => void;
  /** Keyboard/screen-reader alternative to dragging. */
  onMove: (to: number) => void;
  /**
   * Called as sets, reps or kg are typed: with the new numbers once they are valid, or with
   * null while one of them is not (so the day is not saved with a half-typed value).
   */
  onChange: (values: ExercisePrescription | null) => void;
}

const isWhole = (n: number | undefined, max: number): n is number =>
  n !== undefined && Number.isInteger(n) && n >= 1 && n <= max;

/** The text of a number field as it should start: empty for "no weight". */
const textOf = (value: number | undefined) => (value ? String(value) : '');

/** Sets, reps and kg as typed, checked. Returns what to save, or why not. */
function readFields(sets: string, reps: string, weight: string) {
  const s = parseNumberInput(sets);
  const r = parseNumberInput(reps);
  const w = parseNumberInput(weight);
  if (!isWhole(s, MAX_SETS)) return { error: `Sets: a whole number from 1 to ${MAX_SETS}` };
  if (!isWhole(r, MAX_REPS)) return { error: `Reps: a whole number from 1 to ${MAX_REPS}` };
  if (w !== undefined && !(Number.isFinite(w) && w >= 0 && w <= MAX_WEIGHT_KG)) {
    return { error: `Weight: 0 to ${MAX_WEIGHT_KG} kg` };
  }
  return { values: { sets: s, reps: r, targetWeight: w ? w : undefined } };
}

function Field({
  label,
  value,
  onChangeText,
  decimal,
  placeholder,
  invalid,
  accessibilityLabel,
}: {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  decimal?: boolean;
  placeholder?: string;
  invalid?: boolean;
  accessibilityLabel: string;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.field}>
      <Text variant="eyebrow" color="textSecondary">
        {label}
      </Text>
      <TextInput
        accessibilityLabel={accessibilityLabel}
        value={value}
        onChangeText={onChangeText}
        keyboardType={decimal ? 'decimal-pad' : 'number-pad'}
        placeholder={placeholder}
        placeholderTextColor={colors.textSecondary}
        selectTextOnFocus
        style={[
          styles.input,
          typography.body,
          {
            color: colors.text,
            backgroundColor: colors.surfaceAlt,
            borderColor: invalid ? colors.danger : 'transparent',
          },
        ]}
      />
    </View>
  );
}

/**
 * One exercise in the day editor. Drag the handle to reorder (screen readers get move
 * actions instead). Sets, reps and kg are edited right here and go straight into the day, which
 * is saved in one go. Tapping the name opens the rest: the name and the muscles.
 */
export function ExerciseRow({
  exercise,
  index,
  count,
  onEdit,
  onRemove,
  onMove,
  onChange,
}: ExerciseRowProps) {
  const { colors } = useTheme();
  const drag = useReorderableDrag();

  const [sets, setSets] = useState(String(exercise.sets));
  const [reps, setReps] = useState(String(exercise.reps));
  const [weight, setWeight] = useState(textOf(exercise.targetWeight));
  // The numbers the fields last agreed with. When the exercise changes from outside (the details
  // dialog), the fields follow it; changes that came from typing here do not reset what is typed.
  const [seen, setSeen] = useState(exercise);
  if (
    seen.sets !== exercise.sets ||
    seen.reps !== exercise.reps ||
    seen.targetWeight !== exercise.targetWeight
  ) {
    setSeen(exercise);
    setSets(String(exercise.sets));
    setReps(String(exercise.reps));
    setWeight(textOf(exercise.targetWeight));
  }

  const read = readFields(sets, reps, weight);

  /** Updates one field, and tells the day when the three together are valid (or not). */
  const edit = (field: 'sets' | 'reps' | 'weight', text: string) => {
    const next = {
      sets: field === 'sets' ? text : sets,
      reps: field === 'reps' ? text : reps,
      weight: field === 'weight' ? text : weight,
    };
    if (field === 'sets') setSets(text);
    if (field === 'reps') setReps(text);
    if (field === 'weight') setWeight(text);

    const result = readFields(next.sets, next.reps, next.weight);
    if (!result.values) {
      onChange(null);
      return;
    }
    setSeen({ ...exercise, ...result.values });
    onChange(result.values);
  };

  return (
    <View
      accessibilityActions={[
        ...(index > 0 ? [{ name: 'moveUp', label: 'Move up' }] : []),
        ...(index < count - 1 ? [{ name: 'moveDown', label: 'Move down' }] : []),
      ]}
      onAccessibilityAction={(event) => {
        if (event.nativeEvent.actionName === 'moveUp') onMove(index - 1);
        if (event.nativeEvent.actionName === 'moveDown') onMove(index + 1);
      }}
      style={[styles.row, { backgroundColor: colors.surface, borderColor: colors.border }]}
    >
      <View style={styles.top}>
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel={`Reorder ${exercise.name}`}
          accessibilityHint="Press and hold, then drag"
          onPressIn={drag}
          style={styles.handle}
        >
          <Text color="textSecondary" style={styles.handleGlyph}>
            {'☰'}
          </Text>
        </PressableScale>

        <PressableScale
          accessibilityRole="button"
          accessibilityLabel={`Edit ${exercise.name}, ${formatPrescription(exercise)}`}
          accessibilityHint="Change the name and muscles"
          onPress={onEdit}
          style={styles.body}
        >
          <View style={styles.bodyText}>
            <Text variant="label">{exercise.name}</Text>
            <Text variant="caption" color="textSecondary">
              {formatMuscles(exercise.primaryMuscles)}
              {exercise.secondaryMuscles.length > 0
                ? ` (+ ${formatMuscles(exercise.secondaryMuscles)})`
                : ''}
            </Text>
          </View>
        </PressableScale>

        <PressableScale
          accessibilityRole="button"
          accessibilityLabel={`Remove ${exercise.name}`}
          onPress={onRemove}
          hitSlop={4}
          style={styles.remove}
        >
          <Glyph name="close" size={18} color={colors.textSecondary} />
        </PressableScale>
      </View>

      <View style={styles.fields}>
        <Field
          label="Sets"
          value={sets}
          onChangeText={(t) => edit('sets', t)}
          invalid={!isWhole(parseNumberInput(sets), MAX_SETS)}
          accessibilityLabel={`${exercise.name} sets`}
        />
        <Field
          label="Reps"
          value={reps}
          onChangeText={(t) => edit('reps', t)}
          invalid={!isWhole(parseNumberInput(reps), MAX_REPS)}
          accessibilityLabel={`${exercise.name} reps`}
        />
        <Field
          label="kg"
          value={weight}
          onChangeText={(t) => edit('weight', t)}
          decimal
          placeholder="BW"
          invalid={read.error?.startsWith('Weight') ?? false}
          accessibilityLabel={`${exercise.name} weight in kilograms`}
        />
      </View>

      {read.error ? (
        <Text
          variant="caption"
          color="danger"
          style={styles.error}
          accessibilityLiveRegion="polite"
        >
          {read.error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    borderRadius: radius.md,
    borderWidth: 1,
    marginBottom: spacing.sm,
    paddingBottom: spacing.md,
  },
  top: { flexDirection: 'row', alignItems: 'center' },
  handle: {
    width: minTouchTarget,
    minHeight: minTouchTarget + spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  handleGlyph: { fontSize: 20 },
  body: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
  },
  bodyText: { flex: 1, gap: 2 },
  remove: {
    width: compactTouchTarget,
    height: compactTouchTarget,
    marginRight: spacing.xs,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fields: { flexDirection: 'row', gap: spacing.sm, paddingHorizontal: spacing.md },
  field: { flex: 1, gap: spacing.xs },
  input: {
    minHeight: compactTouchTarget,
    paddingHorizontal: spacing.sm,
    borderWidth: 1,
    borderRadius: radius.sm + 2,
    textAlign: 'center',
    fontFamily: fontFamilies.bold,
  },
  error: { paddingHorizontal: spacing.md, paddingTop: spacing.sm },
});
