import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Text } from '@/components/ui';
import { parseNumberInput } from '@/features/plan/exercises';
import { MAX_REPS, MAX_WEIGHT_KG, type SessionSet } from '@/lib/schemas';
import { compactTouchTarget, minTouchTarget, radius, spacing, typography, useTheme } from '@/theme';

export interface SetRowProps {
  /** 0-based position in the exercise. */
  index: number;
  exerciseName: string;
  set: SessionSet;
  onChange: (patch: Partial<Pick<SessionSet, 'reps' | 'weight'>>) => void;
  onToggleDone: () => void;
  /** Omit when the set cannot be removed (last remaining set). */
  onRemove?: () => void;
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
        { color: colors.text, backgroundColor: colors.surface, borderColor: colors.borderStrong },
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
  onRemove,
  disabled,
}: SetRowProps) {
  const { colors } = useTheme();
  const n = index + 1;

  return (
    <View style={styles.row}>
      <Text variant="label" color="textSecondary" style={styles.number}>
        {n}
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
      <Text variant="caption" color="textSecondary">
        kg
      </Text>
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
      <Text variant="caption" color="textSecondary">
        reps
      </Text>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityLabel={`${exerciseName} set ${n} done`}
        accessibilityState={{ checked: set.done, disabled: !!disabled }}
        disabled={disabled}
        onPress={onToggleDone}
        style={[
          styles.done,
          {
            backgroundColor: set.done ? colors.success : colors.surface,
            borderColor: set.done ? colors.success : colors.borderStrong,
          },
          disabled && styles.dim,
        ]}
      >
        <Text variant="label" style={{ color: set.done ? colors.onPrimary : colors.textSecondary }}>
          ✓
        </Text>
      </Pressable>
      {onRemove ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Remove ${exerciseName} set ${n}`}
          disabled={disabled}
          onPress={onRemove}
          style={styles.remove}
        >
          <Text color="textSecondary">✕</Text>
        </Pressable>
      ) : (
        <View style={styles.remove} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  number: { width: 20, textAlign: 'center' },
  field: { flex: 1 },
  input: {
    minHeight: minTouchTarget,
    paddingHorizontal: spacing.sm,
    borderWidth: 1,
    borderRadius: radius.md,
    textAlign: 'center',
  },
  done: {
    width: minTouchTarget,
    height: minTouchTarget,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: spacing.xs,
  },
  remove: {
    width: compactTouchTarget,
    minHeight: compactTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dim: { opacity: 0.5 },
});
