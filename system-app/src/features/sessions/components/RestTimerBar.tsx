import { useEffect, useRef } from 'react';
import { AccessibilityInfo, StyleSheet, Vibration, View } from 'react-native';

import { Button, Text } from '@/components/ui';
import { REST_STEP_SECONDS, formatClock } from '@/features/sessions/logic';
import { radius, spacing, useTheme } from '@/theme';

export interface RestTimerBarProps {
  /** Seconds left. 0 means the rest is over. */
  remaining: number;
  onAdjust: (deltaSeconds: number) => void;
  onDismiss: () => void;
}

/** Countdown shown after a set is ticked. Buzzes once when the rest ends. */
export function RestTimerBar({ remaining, onAdjust, onDismiss }: RestTimerBarProps) {
  const { colors } = useTheme();
  const over = remaining === 0;

  const wasResting = useRef(!over);
  useEffect(() => {
    if (over && wasResting.current) {
      Vibration.vibrate(300);
      AccessibilityInfo.announceForAccessibility('Rest over');
    }
    wasResting.current = !over;
  }, [over]);

  return (
    <View style={[styles.bar, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <View style={styles.time}>
        <Text variant="eyebrow" color="textSecondary">
          {over ? 'Rest over' : 'Rest timer'}
        </Text>
        <Text
          variant="heading"
          color={over ? 'success' : 'text'}
          accessibilityLabel={over ? 'Rest over' : `${remaining} seconds of rest left`}
        >
          {over ? 'Go!' : formatClock(remaining)}
        </Text>
      </View>
      {!over ? (
        <>
          <Button
            title={`-${REST_STEP_SECONDS}s`}
            variant="secondary"
            style={styles.small}
            onPress={() => onAdjust(-REST_STEP_SECONDS)}
            accessibilityLabel={`Shorten rest by ${REST_STEP_SECONDS} seconds`}
          />
          <Button
            title={`+${REST_STEP_SECONDS}s`}
            variant="secondary"
            style={styles.small}
            onPress={() => onAdjust(REST_STEP_SECONDS)}
            accessibilityLabel={`Add ${REST_STEP_SECONDS} seconds of rest`}
          />
        </>
      ) : null}
      <Button title={over ? 'Dismiss' : 'Skip'} style={styles.small} onPress={onDismiss} />
    </View>
  );
}

/** One slim row, so the exercise list and the Complete workout button keep their room. */
const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  time: { flex: 1, minWidth: 0 },
  small: { paddingHorizontal: spacing.sm, minWidth: 52 },
});
