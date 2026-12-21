import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Glyph, Text } from '@/components/ui';
import { formatSet, formatVolume, sessionTotals, setVolume } from '@/features/sessions/logic';
import type { SessionExercise } from '@/lib/schemas';
import { compactTouchTarget, spacing, useTheme } from '@/theme';
import { PressableScale } from '@/components/ui/PressableScale';

/** Height of the closed row, so a list of them can be sized in rows. */
export const EXERCISE_SUMMARY_ROW_HEIGHT = 64;

/** One exercise of a saved workout: its totals on one line, its sets when opened. */
export function ExerciseSummaryRow({
  exercise,
  last,
}: {
  exercise: SessionExercise;
  last: boolean;
}) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const done = exercise.sets.filter((s) => s.done).length;
  const { totalVolume } = sessionTotals([exercise]);

  const summary =
    done === 0
      ? 'Not done'
      : `${done}/${exercise.sets.length} ${exercise.sets.length === 1 ? 'set' : 'sets'}${totalVolume > 0 ? ` · ${formatVolume(totalVolume)}` : ''}`;

  return (
    <View style={!last && { borderBottomColor: colors.border, borderBottomWidth: 1 }}>
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel={`${exercise.name}, ${summary}`}
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen((v) => !v)}
        style={styles.head}
      >
        <View style={styles.title}>
          <Text style={styles.name} numberOfLines={1}>
            {exercise.name}
          </Text>
          <Text variant="caption" color="textSecondary" numberOfLines={1}>
            {summary}
          </Text>
        </View>
        <Glyph
          name={open ? 'chevronDown' : 'chevronRight'}
          size={18}
          color={colors.textSecondary}
        />
      </PressableScale>

      {open ? (
        <View style={styles.sets}>
          {exercise.sets.map((set, index) => (
            <View key={index} style={styles.setRow}>
              <Text color={set.done ? 'text' : 'textSecondary'}>
                Set {index + 1}: {formatSet(set)}
              </Text>
              <Text variant="caption" color="textSecondary">
                {set.done ? (set.weight > 0 ? formatVolume(setVolume(set)) : 'Done') : 'Not done'}
              </Text>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  head: {
    minHeight: EXERCISE_SUMMARY_ROW_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  title: { flex: 1, gap: 2 },
  name: { fontSize: 16, lineHeight: 21, fontWeight: '700', letterSpacing: -0.2 },
  sets: { gap: spacing.xs, paddingBottom: spacing.md, minHeight: compactTouchTarget - 8 },
  setRow: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md },
});
