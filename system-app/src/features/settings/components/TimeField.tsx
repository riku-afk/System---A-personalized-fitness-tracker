import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui';
import {
  displayReminderTime,
  formatReminderTime,
  parseReminderTime,
  shiftReminderTime,
} from '@/features/settings/reminders';
import { fontFamilies, minTouchTarget, spacing, useTheme } from '@/theme';
import { PressableScale } from '@/components/ui/PressableScale';

export interface TimeFieldProps {
  label: string;
  /** `HH:mm`, 24-hour. */
  value: string;
  onChange: (value: string) => void;
  /** Dimmed and not touchable, for when reminders are off. */
  disabled?: boolean;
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
export function TimeField({ label, value, onChange, disabled = false }: TimeFieldProps) {
  const { colors } = useTheme();
  const time = parseReminderTime(value);

  const step = (minutes: number) => onChange(formatReminderTime(shiftReminderTime(time, minutes)));

  const button = (item: (typeof STEPS)[number]) => (
    <PressableScale
      key={item.minutes}
      accessibilityRole="button"
      accessibilityLabel={item.spoken}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={() => step(item.minutes)}
      style={[styles.step, { backgroundColor: colors.surfaceAlt }]}
    >
      <Text variant="label" style={styles.stepText}>
        {item.short}
      </Text>
    </PressableScale>
  );

  return (
    <View style={[styles.wrapper, disabled && styles.disabled]}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.row}>
        {STEPS.slice(0, 2).map(button)}
        <Text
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
  wrapper: { gap: 10 },
  disabled: { opacity: 0.4 },
  label: { fontSize: 15.5, lineHeight: 21, fontFamily: fontFamilies.medium },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  step: {
    minHeight: minTouchTarget,
    minWidth: minTouchTarget,
    paddingHorizontal: spacing.sm,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepText: { fontSize: 13, fontFamily: fontFamilies.semibold },
  time: { flex: 1, textAlign: 'center', fontSize: 20, fontFamily: fontFamilies.monoBold },
});
