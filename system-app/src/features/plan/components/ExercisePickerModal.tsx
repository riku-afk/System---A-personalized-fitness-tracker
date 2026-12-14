import { useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';

import { Button, Chip, Input, ModalSheet, Text } from '@/components/ui';
import { searchExercises, type LibraryExercise } from '@/features/plan/exerciseLibrary';
import { formatMuscles } from '@/features/plan/exercises';
import { radius, spacing, useTheme } from '@/theme';

export interface ExercisePickerModalProps {
  visible: boolean;
  onPick: (exercise: LibraryExercise) => void;
  onCustom: () => void;
  onClose: () => void;
}

export function ExercisePickerModal({
  visible,
  onPick,
  onCustom,
  onClose,
}: ExercisePickerModalProps) {
  const { colors } = useTheme();
  const [query, setQuery] = useState('');
  const results = searchExercises(query);

  return (
    <ModalSheet visible={visible} title="Add exercise" onClose={onClose}>
      <Input
        label="Search exercises"
        value={query}
        onChangeText={setQuery}
        placeholder="e.g. bench, squat, curl"
        autoCorrect={false}
      />
      <Button title="Create custom exercise" variant="secondary" onPress={onCustom} />
      <FlatList
        data={results}
        keyExtractor={(item) => item.id}
        keyboardShouldPersistTaps="handled"
        style={styles.list}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <Text color="textSecondary">
            No matches. Try another search or create a custom exercise.
          </Text>
        }
        renderItem={({ item }) => (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${item.name}, ${formatMuscles(item.primary)}`}
            onPress={() => onPick(item)}
            style={[styles.row, { backgroundColor: colors.surface, borderColor: colors.border }]}
          >
            <View style={styles.rowText}>
              <Text variant="label">{item.name}</Text>
              <Text variant="caption" color="textSecondary">
                {formatMuscles(item.primary)}
              </Text>
            </View>
            <Chip label={item.equipment} />
          </Pressable>
        )}
      />
    </ModalSheet>
  );
}

const styles = StyleSheet.create({
  list: { maxHeight: 360 },
  listContent: { gap: spacing.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    minHeight: 56,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  rowText: { flex: 1, gap: 2 },
});
