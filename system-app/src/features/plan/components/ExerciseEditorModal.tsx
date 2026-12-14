import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Button, Input, ModalSheet } from '@/components/ui';
import { MusclePicker } from '@/features/plan/components/MusclePicker';
import { parseNumberInput } from '@/features/plan/exercises';
import type { MuscleId } from '@/lib/muscles';
import { planExerciseSchema, type PlanExercise } from '@/lib/schemas';
import { spacing } from '@/theme';

export interface ExerciseEditorModalProps {
  /** The exercise being added or edited. Mount with a `key` per exercise so state resets. */
  exercise: PlanExercise;
  isNew: boolean;
  /** Label of the save button for a new exercise (default "Add to day"). */
  addLabel?: string;
  onSave: (exercise: PlanExercise) => void;
  onClose: () => void;
}

type FieldErrors = Partial<
  Record<'name' | 'sets' | 'reps' | 'targetWeight' | 'primaryMuscles' | 'secondaryMuscles', string>
>;

export function ExerciseEditorModal({
  exercise,
  isNew,
  addLabel = 'Add to day',
  onSave,
  onClose,
}: ExerciseEditorModalProps) {
  const [name, setName] = useState(exercise.name);
  const [sets, setSets] = useState(String(exercise.sets));
  const [reps, setReps] = useState(String(exercise.reps));
  const [weight, setWeight] = useState(exercise.targetWeight ? String(exercise.targetWeight) : '');
  const [primary, setPrimary] = useState<MuscleId[]>(exercise.primaryMuscles);
  const [secondary, setSecondary] = useState<MuscleId[]>(exercise.secondaryMuscles);
  const [errors, setErrors] = useState<FieldErrors>({});

  const submit = () => {
    const result = planExerciseSchema.safeParse({
      id: exercise.id,
      name,
      sets: parseNumberInput(sets),
      reps: parseNumberInput(reps),
      targetWeight: parseNumberInput(weight),
      primaryMuscles: primary,
      secondaryMuscles: secondary,
      order: exercise.order,
    });

    if (result.success) {
      onSave(result.data);
      return;
    }

    const next: FieldErrors = {};
    for (const issue of result.error.issues) {
      const field = issue.path[0] as keyof FieldErrors | undefined;
      if (field && !next[field]) next[field] = issue.message;
    }
    setErrors(next);
  };

  return (
    <ModalSheet visible title={isNew ? 'Add exercise' : 'Edit exercise'} onClose={onClose}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.form}>
        <Input
          label="Exercise name"
          value={name}
          onChangeText={setName}
          error={errors.name}
          autoCapitalize="words"
          maxLength={50}
        />
        <View style={styles.row}>
          <View style={styles.cell}>
            <Input
              label="Sets"
              value={sets}
              onChangeText={setSets}
              error={errors.sets}
              keyboardType="number-pad"
            />
          </View>
          <View style={styles.cell}>
            <Input
              label="Reps"
              value={reps}
              onChangeText={setReps}
              error={errors.reps}
              keyboardType="number-pad"
            />
          </View>
          <View style={styles.cell}>
            <Input
              label="Weight (kg)"
              value={weight}
              onChangeText={setWeight}
              error={errors.targetWeight}
              keyboardType="decimal-pad"
              placeholder="Optional"
            />
          </View>
        </View>
        <MusclePicker
          primary={primary}
          secondary={secondary}
          onChange={(next) => {
            setPrimary(next.primary);
            setSecondary(next.secondary);
          }}
          error={errors.primaryMuscles ?? errors.secondaryMuscles}
        />
      </ScrollView>
      {/* Outside the scroll area, so it is always reachable on a short screen. */}
      <Button title={isNew ? addLabel : 'Save changes'} onPress={submit} />
    </ModalSheet>
  );
}

const styles = StyleSheet.create({
  form: { gap: spacing.lg, paddingBottom: spacing.lg },
  row: { flexDirection: 'row', gap: spacing.sm },
  cell: { flex: 1 },
});
