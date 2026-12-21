import { AccessibilityInfo, StyleSheet, View, type LayoutChangeEvent } from 'react-native';

import { Glyph, Text } from '@/components/ui';
import { PressableScale } from '@/components/ui/PressableScale';
import { RiseIn } from '@/components/ui/RiseIn';
import { formatMuscles } from '@/features/plan/exercises';
import { SET_COLUMNS, SetRow } from '@/features/sessions/components/SetRow';
import {
  formatPreviousSet,
  formatVolume,
  isExerciseDone,
  sessionTotals,
  type LiveExercise,
} from '@/features/sessions/logic';
import { MAX_SETS, type SessionSet } from '@/lib/schemas';
import { compactTouchTarget, radius, spacing, useTheme } from '@/theme';
import { motion } from '@/theme/motion';

export interface ExerciseBlockProps {
  exercise: LiveExercise;
  /** 1-based place in the workout. */
  position: number;
  open: boolean;
  /** Sets done the last time this exercise was saved, for the Previous column. */
  previous: readonly SessionSet[] | null;
  onToggleOpen: () => void;
  onChangeSet: (index: number, patch: Partial<Pick<SessionSet, 'reps' | 'weight'>>) => void;
  onToggleSet: (index: number) => void;
  onAddSet: () => void;
  onRemoveSet: (index: number) => void;
  onToggleSkip: () => void;
  onLayout?: (event: LayoutChangeEvent) => void;
}

/**
 * One exercise in the workout list. The open one shows its set table; finished ones fold up
 * to a one-line summary and open again with a tap.
 */
export function ExerciseBlock({
  exercise,
  position,
  open,
  previous,
  onToggleOpen,
  onChangeSet,
  onToggleSet,
  onAddSet,
  onRemoveSet,
  onToggleSkip,
  onLayout,
}: ExerciseBlockProps) {
  const { colors } = useTheme();
  const { name, skipped, sets } = exercise;
  const done = isExerciseDone(exercise);
  const doneSets = sets.filter((s) => s.done).length;
  const { totalVolume } = sessionTotals([exercise]);
  const expanded = open && !skipped;

  const subtitle = skipped
    ? 'Skipped'
    : expanded
      ? formatMuscles(exercise.primaryMuscles)
      : done
        ? `${doneSets} ${doneSets === 1 ? 'set' : 'sets'}${totalVolume > 0 ? ` · ${formatVolume(totalVolume)}` : ''}`
        : `${exercise.targetSets} × ${exercise.targetReps}${exercise.targetWeight ? ` · ${exercise.targetWeight} kg` : ' · bodyweight'}`;

  return (
    <RiseIn
      onLayout={onLayout}
      rise={motion.enter.rise}
      ms={motion.enter.ms}
      delay={Math.min(position - 1, motion.enter.maxStaggered) * motion.enter.staggerMs}
      style={[
        styles.block,
        {
          backgroundColor: colors.surface,
          borderColor: expanded ? colors.borderStrong : colors.border,
        },
        skipped && styles.skipped,
      ]}
    >
      <View style={styles.headRow}>
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel={`${name}, ${subtitle}`}
          accessibilityState={{ expanded }}
          onPress={onToggleOpen}
          style={styles.head}
        >
          <View
            style={[
              styles.status,
              {
                backgroundColor: done && !skipped ? colors.primary : colors.surfaceAlt,
              },
            ]}
          >
            {done && !skipped ? (
              <Glyph name="check" size={14} strokeWidth={2.8} color={colors.onPrimary} />
            ) : skipped ? (
              <Glyph name="close" size={13} color={colors.textSecondary} />
            ) : (
              <Text variant="caption" style={{ fontWeight: '800', color: colors.text }}>
                {position}
              </Text>
            )}
          </View>
          <View style={styles.title}>
            <Text variant="label" numberOfLines={1}>
              {name}
            </Text>
            <Text variant="caption" color="textSecondary" numberOfLines={1}>
              {subtitle}
            </Text>
          </View>
          {skipped ? null : (
            <Glyph
              name={expanded ? 'chevronDown' : 'chevronRight'}
              size={18}
              color={colors.textSecondary}
            />
          )}
        </PressableScale>
        {skipped ? (
          <PressableScale
            accessibilityRole="button"
            accessibilityLabel={`Restore ${name}`}
            onPress={onToggleSkip}
            style={[styles.restore, { backgroundColor: colors.surfaceAlt }]}
          >
            <Text variant="label" color="primary">
              Restore
            </Text>
          </PressableScale>
        ) : null}
      </View>

      {expanded ? (
        <RiseIn rise={motion.body.rise} ms={motion.body.ms} style={styles.body}>
          <View
            style={styles.thead}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          >
            <Text variant="eyebrow" color="textSecondary" style={styles.colNumber}>
              Set
            </Text>
            <Text variant="eyebrow" color="textSecondary" style={styles.colPrevious}>
              Previous
            </Text>
            <Text variant="eyebrow" color="textSecondary" style={styles.colField}>
              kg
            </Text>
            <Text variant="eyebrow" color="textSecondary" style={styles.colField}>
              Reps
            </Text>
            <View style={styles.colDone} />
          </View>

          {sets.map((set, index) => (
            <SetRow
              // Sets have no identity of their own; the index is their identity.
              key={index}
              index={index}
              exerciseName={name}
              set={set}
              previous={previous?.[index] ? formatPreviousSet(previous[index]) : undefined}
              onChange={(patch) => onChangeSet(index, patch)}
              onToggleDone={() => {
                AccessibilityInfo.announceForAccessibility(
                  `${name} set ${index + 1} ${set.done ? 'not done' : 'done'}`,
                );
                onToggleSet(index);
              }}
            />
          ))}

          <View style={styles.foot}>
            {sets.length < MAX_SETS ? (
              <PressableScale
                accessibilityRole="button"
                accessibilityLabel={`Add set to ${name}`}
                onPress={onAddSet}
                style={styles.footButton}
              >
                <Glyph name="plus" size={14} color={colors.primary} />
                <Text variant="label" color="primary">
                  Add set
                </Text>
              </PressableScale>
            ) : null}
            {sets.length > 1 ? (
              <PressableScale
                accessibilityRole="button"
                accessibilityLabel={`Remove ${name} set ${sets.length}`}
                onPress={() => onRemoveSet(sets.length - 1)}
                style={styles.footButton}
              >
                <Glyph name="minus" size={14} color={colors.textSecondary} />
                <Text variant="label" color="textSecondary">
                  Set
                </Text>
              </PressableScale>
            ) : null}
            <View style={styles.spacer} />
            <PressableScale
              accessibilityRole="button"
              accessibilityLabel={`Skip ${name}`}
              onPress={onToggleSkip}
              style={styles.footButton}
            >
              <Text variant="label" color="textSecondary">
                Skip exercise
              </Text>
            </PressableScale>
          </View>
        </RiseIn>
      ) : null}
    </RiseIn>
  );
}

const styles = StyleSheet.create({
  block: { borderRadius: radius.card, borderWidth: 1, overflow: 'hidden' },
  skipped: { opacity: 0.7 },
  headRow: { flexDirection: 'row', alignItems: 'center' },
  head: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 64,
    paddingHorizontal: spacing.lg,
  },
  status: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { flex: 1, gap: 1 },
  restore: {
    minHeight: compactTouchTarget,
    marginRight: spacing.md,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { paddingBottom: spacing.sm },
  thead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xs,
  },
  colNumber: { width: SET_COLUMNS.number, textAlign: 'center' },
  colPrevious: { flex: SET_COLUMNS.previous, textAlign: 'center' },
  colField: { flex: SET_COLUMNS.field, textAlign: 'center' },
  colDone: { width: SET_COLUMNS.done },
  foot: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.xs,
  },
  footButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: compactTouchTarget,
    paddingHorizontal: spacing.sm,
  },
  spacer: { flex: 1 },
});
