import { useEffect, useRef, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { Glyph, Text } from '@/components/ui';
import { PressableScale } from '@/components/ui/PressableScale';
import { parseNumberInput } from '@/features/plan/exercises';
import { MAX_REPS, MAX_WEIGHT_KG, type SessionSet } from '@/lib/schemas';
import { fontFamilies, radius, spacing, typography, useTheme } from '@/theme';
import { motion } from '@/theme/motion';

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

  // 0 = open, 1 = done. The "done" colours sit on top and fade in, so only opacity moves.
  const done = useSharedValue(set.done ? 1 : 0);
  const pop = useSharedValue(1);
  const wasDone = useRef(set.done);
  useEffect(() => {
    if (wasDone.current === set.done) return;
    wasDone.current = set.done;
    done.value = withTiming(set.done ? 1 : 0, { duration: motion.tick.fadeMs });
    // A small pop on ticking only, so unticking stays quiet.
    if (set.done) {
      pop.value = withSequence(
        withTiming(motion.tick.popScale, { duration: motion.tick.popInMs }),
        withTiming(1, { duration: motion.tick.popOutMs }),
      );
    }
  }, [set.done, done, pop]);
  const fillStyle = useAnimatedStyle(() => ({ opacity: done.value }));
  const idleGlyphStyle = useAnimatedStyle(() => ({ opacity: 1 - done.value }));
  const popStyle = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));

  return (
    <View style={styles.row}>
      <Animated.View
        pointerEvents="none"
        style={[styles.rowFill, { backgroundColor: colors.primarySoft }, fillStyle]}
      />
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
      <PressableScale
        accessibilityRole="checkbox"
        accessibilityLabel={`${exerciseName} set ${n} done`}
        accessibilityState={{ checked: set.done, disabled: !!disabled }}
        disabled={disabled}
        onPress={onToggleDone}
        style={[styles.done, { backgroundColor: colors.surfaceAlt }, disabled && styles.dim]}
      >
        <Animated.View
          pointerEvents="none"
          style={[styles.doneFill, { backgroundColor: colors.primary }, fillStyle]}
        />
        <Animated.View style={[styles.glyph, popStyle]}>
          <Animated.View style={[StyleSheet.absoluteFill, idleGlyphStyle]}>
            <Glyph name="check" size={GLYPH} strokeWidth={2.6} color={colors.textSecondary} />
          </Animated.View>
          <Animated.View style={[StyleSheet.absoluteFill, fillStyle]}>
            <Glyph name="check" size={GLYPH} strokeWidth={2.6} color={colors.onPrimary} />
          </Animated.View>
        </Animated.View>
      </PressableScale>
    </View>
  );
}

const TICK = 40;
const GLYPH = 18;
const TICK_RADIUS = radius.sm + 2;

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
  rowFill: { ...StyleSheet.absoluteFill },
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
    borderRadius: TICK_RADIUS,
    alignItems: 'center',
    justifyContent: 'center',
  },
  doneFill: { ...StyleSheet.absoluteFill, borderRadius: TICK_RADIUS },
  glyph: { width: GLYPH, height: GLYPH },
  dim: { opacity: 0.5 },
});
