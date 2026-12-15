import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui';
import {
  displayReminderTime,
  formatReminderTime,
  parseReminderTime,
  shiftReminderTime,
} from '@/features/settings/reminders';
import { minTouchTarget, radius, spacing, useTheme } from '@/theme';

export interface TimeFieldProps {
  label: string;
  /** `HH:mm`, 24-hour. */
  value: string;
  onChange: (value: string) => void;
}

const STEPS = [
  { minutes: -60, short: '−1 h', spoken: 'Earlier by 1 hour' },
  { minutes: -15, short: '−15 m', spoken: 'Earlier by 15 minutes' },
  { minutes: 15, short: '+15 m', spoken: 'Later by 15 minutes' },
  { minutes: 60, short: '+1 h', spoken: 'Later by 1 hour' },
] as const;

/**
 * Time picker built from steps, so it looks and behaves the same on Android,
 * iOS and web (the native time pickers do not run on web).
 */
export function TimeField({ label, value, onChange }: TimeFieldProps) {
  const { colors } = useTheme();
  const time = parseReminderTime(value);

  const step = (minutes: number) => onChange(formatReminderTime(shiftReminderTime(time, minutes)));

  const button = (item: (typeof STEPS)[number]) => (
    <Pressable
      key={item.minutes}
      accessibilityRole="button"
      accessibilityLabel={item.spoken}
      onPress={() => step(item.minutes)}
      style={[
        styles.step,
        { backgroundColor: colors.surfaceAlt, borderColor: colors.borderStrong },
      ]}
    >
      <Text variant="label">{item.short}</Text>
    </Pressable>
  );

  return (
    <View style={styles.wrapper}>
      <Text variant="label" color="textSecondary">
        {label}
      </Text>
      <View style={styles.row}>
        {STEPS.slice(0, 2).map(button)}
        <Text
          variant="heading"
          accessibilityLabel={`${label}: ${displayReminderTime(value)}`}
          accessibilityLiveRegion="polite"
          style={styles.time}
        >
          {displayReminderTime(value)}
        </Text>
        {STEPS.slice(2).map(button)}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: spacing.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  step: {
    minHeight: minTouchTarget,
    minWidth: minTouchTarget,
    paddingHorizontal: spacing.sm,
    borderWidth: 1,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  time: { flex: 1, textAlign: 'center' },
});
