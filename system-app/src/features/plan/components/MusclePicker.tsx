import { StyleSheet, View } from 'react-native';

import { Chip, Text } from '@/components/ui';
import { MUSCLE_GROUPS, MUSCLES, musclesInGroup, type MuscleId } from '@/lib/muscles';
import { spacing } from '@/theme';

export interface MusclePickerProps {
  primary: MuscleId[];
  secondary: MuscleId[];
  onChange: (next: { primary: MuscleId[]; secondary: MuscleId[] }) => void;
  error?: string;
}

/**
 * Muscles grouped by body area. Tapping a chip cycles
 * not targeted -> primary (orange) -> secondary (blue) -> not targeted.
 */
export function MusclePicker({ primary, secondary, onChange, error }: MusclePickerProps) {
  const cycle = (id: MuscleId) => {
    if (primary.includes(id)) {
      onChange({ primary: primary.filter((m) => m !== id), secondary: [...secondary, id] });
    } else if (secondary.includes(id)) {
      onChange({ primary, secondary: secondary.filter((m) => m !== id) });
    } else {
      onChange({ primary: [...primary, id], secondary });
    }
  };

  return (
    <View style={styles.wrapper}>
      <Text variant="label" color="textSecondary">
        Target muscles
      </Text>
      <Text variant="caption" color="textSecondary">
        Tap once for primary (orange), twice for secondary (blue), three times to clear.
      </Text>
      {MUSCLE_GROUPS.map((group) => (
        <View key={group.id} style={styles.group}>
          <Text variant="caption" color="textSecondary">
            {group.label}
          </Text>
          <View style={styles.chips}>
            {musclesInGroup(group.id).map((id) => {
              const role = primary.includes(id)
                ? 'primary'
                : secondary.includes(id)
                  ? 'secondary'
                  : 'none';
              return (
                <Chip
                  key={id}
                  label={MUSCLES[id].label}
                  tone={role === 'none' ? 'neutral' : role}
                  accessibilityLabel={`${MUSCLES[id].label}, ${role === 'none' ? 'not targeted' : role}`}
                  accessibilityHint="Changes how this muscle is targeted"
                  onPress={() => cycle(id)}
                />
              );
            })}
          </View>
        </View>
      ))}
      {error ? (
        <Text variant="caption" color="danger" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: spacing.sm },
  group: { gap: spacing.xs },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
