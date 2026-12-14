import { StyleSheet, View } from 'react-native';

import { AnatomyMap } from '@/components/AnatomyMap';
import { Card, Chip, Text } from '@/components/ui';
import { untrainedMuscles, weekHighlights } from '@/features/plan/anatomy';
import { MUSCLES, MUSCLE_IDS, type MuscleId } from '@/lib/muscles';
import type { Sex } from '@/lib/schemas';
import { spacing, useTheme } from '@/theme';

export interface MuscleCoverageCardProps {
  sex: Sex;
  /** Days each muscle was trained this week. */
  counts: Record<MuscleId, number>;
}

/** Small front and back maps of the muscles trained this week. */
export function MuscleCoverageCard({ sex, counts }: MuscleCoverageCardProps) {
  const { colors } = useTheme();
  const trained = MUSCLE_IDS.filter((id) => counts[id] > 0);
  const missing = untrainedMuscles(counts);

  const label =
    trained.length === 0
      ? 'No muscles trained yet this week.'
      : `Muscles trained this week: ${trained.map((id) => MUSCLES[id].label).join(', ')}.`;

  return (
    <Card>
      <Text variant="heading" accessibilityRole="header">
        Muscles this week
      </Text>

      {trained.length === 0 ? (
        <Text color="textSecondary">
          Finish a workout and the muscles you trained light up here.
        </Text>
      ) : null}

      <View accessible accessibilityRole="image" accessibilityLabel={label} style={styles.maps}>
        <AnatomyMap
          sex={sex}
          side="front"
          data={weekHighlights(counts, 'front')}
          colors={colors.muscleHeat}
          scale={0.5}
          accessibilityLabel="Front view"
        />
        <AnatomyMap
          sex={sex}
          side="back"
          data={weekHighlights(counts, 'back')}
          colors={colors.muscleHeat}
          scale={0.5}
          accessibilityLabel="Back view"
        />
      </View>

      {trained.length > 0 ? (
        <>
          <View
            style={styles.legend}
            accessibilityLabel="Shade legend: darker means trained more days"
          >
            <Text variant="caption" color="textSecondary">
              1 day
            </Text>
            {colors.muscleHeat.map((shade) => (
              <View key={shade} style={[styles.swatch, { backgroundColor: shade }]} />
            ))}
            <Text variant="caption" color="textSecondary">
              4+
            </Text>
          </View>
          {missing.length > 0 ? (
            <>
              <Text variant="label" color="textSecondary">
                Still to train
              </Text>
              <View style={styles.chips}>
                {missing.map((id) => (
                  <Chip key={id} label={MUSCLES[id].label} />
                ))}
              </View>
            </>
          ) : (
            <Text color="success">Every muscle is covered this week.</Text>
          )}
        </>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  maps: { flexDirection: 'row', justifyContent: 'center', gap: spacing.lg },
  legend: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  swatch: { width: 20, height: 20, borderRadius: 4 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
