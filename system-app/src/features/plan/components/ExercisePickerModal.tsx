import { useState } from 'react';
import { FlatList, ScrollView, SectionList, StyleSheet, TextInput, View } from 'react-native';

import { Button, Chip, ModalSheet, Text } from '@/components/ui';
import {
  EXERCISE_LIBRARY,
  browseExercises,
  sectionExercises,
  type ExerciseFilter,
  type LibraryExercise,
} from '@/features/plan/exerciseLibrary';
import { formatMuscles } from '@/features/plan/exercises';
import { MUSCLE_GROUPS } from '@/lib/muscles';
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

export interface ExercisePickerModalProps {
  visible: boolean;
  /** Called once with everything the user ticked, in the order they ticked it. */
  onAdd: (exercises: LibraryExercise[]) => void;
  onCustom: () => void;
  onClose: () => void;
  /** How many more exercises fit (e.g. 30 per day minus what is already there). */
  limit?: number;
}

const FILTERS: { id: ExerciseFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  ...MUSCLE_GROUPS,
];

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function ExercisePickerModal({
  visible,
  onAdd,
  onCustom,
  onClose,
  limit = Infinity,
}: ExercisePickerModalProps) {
  const { colors } = useTheme();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<ExerciseFilter>('all');
  /** Ids of the ticked exercises, in tick order. Kept while searching and switching categories. */
  const [selected, setSelected] = useState<string[]>([]);

  const results = browseExercises(query, filter);
  const groupLabel = MUSCLE_GROUPS.find((g) => g.id === filter)?.label;
  const atLimit = selected.length >= limit;

  const toggle = (id: string) =>
    setSelected((current) => {
      if (current.includes(id)) return current.filter((x) => x !== id);
      return current.length >= limit ? current : [...current, id];
    });

  const addSelected = () => {
    const chosen = selected
      .map((id) => EXERCISE_LIBRARY.find((ex) => ex.id === id))
      .filter((ex): ex is LibraryExercise => ex !== undefined);
    reset();
    onAdd(chosen);
  };

  /** Start fresh the next time the picker opens. */
  const reset = () => {
    setQuery('');
    setFilter('all');
    setSelected([]);
  };
  const close = () => {
    reset();
    onClose();
  };

  const renderItem = ({ item }: { item: LibraryExercise }) => {
    const checked = selected.includes(item.id);
    return (
      <PressableScale
        accessibilityRole="checkbox"
        accessibilityState={{ checked }}
        accessibilityLabel={`${item.name}, ${formatMuscles(item.primary)}`}
        onPress={() => toggle(item.id)}
        style={({ pressed }) => [
          styles.row,
          {
            backgroundColor: checked ? colors.surfaceAlt : colors.surface,
            borderColor: checked ? colors.primary : colors.borderStrong,
          },
          pressed && styles.pressed,
        ]}
      >
        <View style={styles.rowText}>
          <Text variant="label" style={styles.rowTitle}>
            {item.name}
          </Text>
          <Text variant="caption" color="textSecondary">
            {formatMuscles(item.primary)} {'·'} {item.equipment}
          </Text>
        </View>
        <View
          style={[
            styles.check,
            {
              backgroundColor: checked ? colors.primary : 'transparent',
              borderColor: checked ? colors.primary : colors.borderStrong,
            },
          ]}
        >
          {checked ? (
            <Text variant="label" style={{ color: colors.onPrimary }}>
              ✓
            </Text>
          ) : null}
        </View>
      </PressableScale>
    );
  };

  const empty = (
    <View style={styles.empty}>
      <Text color="textSecondary" style={styles.emptyText}>
        {groupLabel
          ? `No ${groupLabel.toLowerCase()} exercises match. Try another search or category, or create a custom exercise.`
          : 'No matches. Try another search or create a custom exercise.'}
      </Text>
    </View>
  );

  return (
    <ModalSheet visible={visible} title="Add exercises" onClose={close} tall>
      <TextInput
        accessibilityLabel="Search exercises"
        value={query}
        onChangeText={setQuery}
        placeholder="Search exercises"
        placeholderTextColor={colors.textSecondary}
        autoCorrect={false}
        clearButtonMode="while-editing"
        style={[
          styles.search,
          typography.body,
          { fontFamily: fontFamilies.regular },
          { color: colors.text, backgroundColor: colors.surfaceAlt },
        ]}
      />

      <View
        accessibilityRole="tablist"
        accessibilityLabel="Exercise category"
        style={styles.filterWrap}
      >
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          style={styles.filterScroll}
          contentContainerStyle={styles.filters}
        >
          {FILTERS.map(({ id, label }) => (
            <Chip
              key={id}
              label={label}
              tone={filter === id ? 'accent' : 'neutral'}
              selected={filter === id}
              accessibilityLabel={id === 'all' ? 'All categories' : `${label} exercises`}
              onPress={() => setFilter(id)}
            />
          ))}
        </ScrollView>
      </View>

      <View style={styles.listHeader}>
        <Text variant="caption" color="textSecondary" accessibilityLiveRegion="polite">
          {plural(results.length, 'exercise', 'exercises')}
        </Text>
        <Button
          title="Create custom exercise"
          variant="ghost"
          onPress={onCustom}
          disabled={selected.length > 0}
          accessibilityHint={
            selected.length > 0 ? 'Add or clear your selected exercises first' : undefined
          }
          style={styles.custom}
        />
      </View>

      <View style={styles.listArea}>
        {filter === 'all' ? (
          // Browsing everything: grouped under a heading per category.
          <SectionList
            sections={sectionExercises(results)}
            keyExtractor={(item) => item.id}
            keyboardShouldPersistTaps="handled"
            stickySectionHeadersEnabled={false}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.listContent}
            ListEmptyComponent={empty}
            renderSectionHeader={({ section }) => (
              <Text
                variant="label"
                color="textSecondary"
                accessibilityRole="header"
                style={styles.sectionTitle}
              >
                {section.title}
              </Text>
            )}
            renderItem={renderItem}
          />
        ) : (
          // One category: a flat list, so nothing else is shown.
          <FlatList
            data={results}
            keyExtractor={(item) => item.id}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.listContent}
            ListEmptyComponent={empty}
            renderItem={renderItem}
          />
        )}
      </View>

      {atLimit && Number.isFinite(limit) ? (
        <Text variant="caption" color="warning" accessibilityLiveRegion="polite">
          That is the most you can add here ({limit}).
        </Text>
      ) : null}

      <View style={[styles.footer, { borderTopColor: colors.border }]}>
        {selected.length > 0 ? (
          <View style={styles.clear}>
            <Button title="Clear" variant="secondary" onPress={() => setSelected([])} />
          </View>
        ) : null}
        <View style={styles.add}>
          <Button
            title={
              selected.length === 0
                ? 'Select exercises to add'
                : `Add ${plural(selected.length, 'exercise', 'exercises')}`
            }
            onPress={addSelected}
            disabled={selected.length === 0}
          />
        </View>
      </View>
    </ModalSheet>
  );
}

const styles = StyleSheet.create({
  search: {
    minHeight: minTouchTarget,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
  },
  // `minWidth: 0` + `flexGrow: 0`: the scrolling chip row must not widen the sheet or claim
  // height from the list below it.
  filterWrap: { minWidth: 0, flexGrow: 0, flexShrink: 0 },
  filterScroll: { flexGrow: 0 },
  filters: { gap: spacing.sm, paddingRight: spacing.lg },
  listHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  custom: { minHeight: compactTouchTarget, paddingHorizontal: spacing.sm },
  listArea: { flex: 1, minHeight: 120 },
  listContent: { gap: spacing.sm, paddingBottom: spacing.sm },
  sectionTitle: {
    marginTop: spacing.md,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    fontSize: 12,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    minHeight: 64,
    borderRadius: radius.lg,
    borderWidth: 1.5,
  },
  rowText: { flex: 1, minWidth: 0, gap: 2 },
  rowTitle: { fontSize: 15 },
  check: {
    width: 26,
    height: 26,
    borderRadius: radius.pill,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.8 },
  empty: { paddingVertical: spacing.xl, alignItems: 'center' },
  emptyText: { textAlign: 'center' },
  footer: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  clear: { flex: 1 },
  add: { flex: 2 },
});
