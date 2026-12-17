import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Glyph, Text } from '@/components/ui';
import { parseNumberInput } from '@/features/plan/exercises';
import { MAX_REPS, MAX_WEIGHT_KG, type SessionSet } from '@/lib/schemas';
import { fontFamilies, radius, spacing, typography, useTheme } from '@/theme';

export interface SetRowProps {
  /** 0-based position in the exercise. */
  index: number;
  exerciseName: string;
  set: SessionSet;
  onChange: (patch: Partial<Pick<SessionSet, 'reps' | 'weight'>>) => void;
  onToggleDone: () => void;
  /** What was lifted in this set last time, e.g. "50 × 8". */
  previous?: string;
  disabled?: boolean;
}

/**
 * A number the user types. Keeps its own text so "12." or an empty box can sit
 * there mid-edit, and only reports values that parse and are in range.
 */
function NumberBox({
  value,
  max,
  integer,
  label,
  disabled,
  onChange,
}: {
  value: number;
  max: number;
  integer: boolean;
  label: string;
  disabled?: boolean;
  onChange: (value: number) => void;
}) {
  const { colors } = useTheme();
  const [text, setText] = useState(String(value));
  const [lastValue, setLastValue] = useState(value);

  // The value changed from outside (row removed, set added): show it.
  if (value !== lastValue) {
    setLastValue(value);
    if (parseNumberInput(text) !== value) setText(String(value));
  }

  const handle = (next: string) => {
    // Reject keystrokes that could never become a valid number (letters, a
    // second dot, values over the limit), so the box never shows something the
    // saved set does not hold.
    if (!(integer ? /^\d*$/ : /^\d*[.,]?\d*$/).test(next)) return;
    const parsed = parseNumberInput(next);
    if (parsed !== undefined && Number.isFinite(parsed) && parsed > max) return;

    setText(next);
    // Empty counts as 0; a lone "." is mid-edit and not a number yet.
    const committed = parsed === undefined ? 0 : parsed;
    if (Number.isFinite(committed)) {
      setLastValue(committed);
      onChange(committed);
    }
  };

  return (
    <TextInput
      accessibilityLabel={label}
      value={text}
      onChangeText={handle}
      editable={!disabled}
      keyboardType={integer ? 'number-pad' : 'decimal-pad'}
      selectTextOnFocus
      style={[
        styles.input,
        typography.body,
        { color: colors.text, backgroundColor: colors.surfaceAlt, borderColor: 'transparent' },
        disabled && styles.dim,
      ]}
    />
  );
}

export function SetRow({
  index,
  exerciseName,
  set,
  onChange,
  onToggleDone,
  previous,
  disabled,
}: SetRowProps) {
  const { colors } = useTheme();
  const n = index + 1;

  return (
    <View style={[styles.row, set.done && { backgroundColor: colors.primarySoft }]}>
      <Text variant="label" color="textSecondary" style={styles.number}>
        {n}
      </Text>
      <Text
        variant="caption"
        color="textSecondary"
        style={styles.previous}
        numberOfLines={1}
        accessibilityLabel={previous ? `Last time ${previous}` : 'No previous set'}
      >
        {previous ?? '–'}
      </Text>
      <View style={styles.field}>
        <NumberBox
          value={set.weight}
          max={MAX_WEIGHT_KG}
          integer={false}
          label={`${exerciseName} set ${n} weight in kilograms`}
          disabled={disabled}
          onChange={(weight) => onChange({ weight })}
        />
      </View>
      <View style={styles.field}>
        <NumberBox
          value={set.reps}
          max={MAX_REPS}
          integer
          label={`${exerciseName} set ${n} reps`}
          disabled={disabled}
          onChange={(reps) => onChange({ reps })}
        />
      </View>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityLabel={`${exerciseName} set ${n} done`}
        accessibilityState={{ checked: set.done, disabled: !!disabled }}
        disabled={disabled}
        onPress={onToggleDone}
        style={[
          styles.done,
          { backgroundColor: set.done ? colors.primary : colors.surfaceAlt },
          disabled && styles.dim,
        ]}
      >
        <Glyph
          name="check"
          size={18}
          strokeWidth={2.6}
          color={set.done ? colors.onPrimary : colors.textSecondary}
        />
      </Pressable>
    </View>
  );
}

const TICK = 40;

/** Column widths shared with the table header in the exercise block. */
export const SET_COLUMNS = { number: 26, previous: 1.25, field: 1, done: TICK } as const;

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.lg,
  },
  number: { width: SET_COLUMNS.number, textAlign: 'center' },
  previous: { flex: SET_COLUMNS.previous, textAlign: 'center' },
  field: { flex: SET_COLUMNS.field },
  input: {
    minHeight: TICK,
    paddingHorizontal: spacing.xs,
    borderWidth: 1,
    borderRadius: radius.sm + 2,
    textAlign: 'center',
    fontFamily: fontFamilies.bold,
  },
  done: {
    width: TICK,
    height: TICK,
    borderRadius: radius.sm + 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dim: { opacity: 0.5 },
});
