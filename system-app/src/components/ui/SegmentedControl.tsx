import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/Text';
import { fontFamilies, minTouchTarget, radius, spacing, useTheme } from '@/theme';
import { PressableScale } from '@/components/ui/PressableScale';

export interface SegmentedControlProps<T extends string> {
  label: string;
  options: readonly { value: T; label: string }[];
  value: T | undefined;
  onChange: (value: T) => void;
  error?: string;
  /** Keep the label for screen readers but do not show it, when the options explain themselves. */
  hideLabel?: boolean;
}

export function SegmentedControl<T extends string>({
  label,
  options,
  value,
  onChange,
  error,
  hideLabel = false,
}: SegmentedControlProps<T>) {
  const { colors, scheme } = useTheme();

  return (
    <View style={styles.wrapper}>
      {hideLabel ? null : (
        <Text variant="label" color="textSecondary">
          {label}
        </Text>
      )}
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={label}
        style={[
          styles.row,
          {
            backgroundColor: colors.surfaceAlt,
            borderColor: error ? colors.danger : 'transparent',
          },
        ]}
      >
        {options.map((option) => {
          const selected = option.value === value;
          return (
            <PressableScale
              key={option.value}
              accessibilityRole="radio"
              accessibilityLabel={option.label}
              accessibilityState={{ selected }}
              onPress={() => onChange(option.value)}
              style={[
                styles.option,
                selected && [
                  styles.selected,
                  { backgroundColor: scheme === 'dark' ? colors.border : colors.surface },
                ],
              ]}
            >
              <Text
                variant="label"
                style={[
                  styles.optionText,
                  { color: selected ? colors.text : colors.textSecondary },
                ]}
              >
                {option.label}
              </Text>
            </PressableScale>
          );
        })}
      </View>
      {error ? (
        <Text variant="caption" color="danger" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: spacing.xs },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 2,
    padding: 3,
    borderWidth: 1,
    borderRadius: radius.md,
  },
  option: {
    flex: 1,
    flexBasis: 60,
    minHeight: minTouchTarget - spacing.sm,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selected: {
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
    elevation: 1,
  },
  optionText: { fontSize: 13, fontFamily: fontFamilies.semibold },
});
