import { useEffect, useRef } from 'react';
import { AccessibilityInfo, StyleSheet, Vibration, View } from 'react-native';

import { Pip } from '@/components/Pip';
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
      <View style={styles.top}>
        <View style={styles.time}>
          <Text variant="eyebrow" color="textSecondary">
            {over ? 'Rest over' : 'Rest timer'}
          </Text>
          <Text
            variant="title"
            color={over ? 'success' : 'text'}
            accessibilityLabel={over ? 'Rest over' : `${remaining} seconds of rest left`}
          >
            {over ? 'Go!' : formatClock(remaining)}
          </Text>
        </View>
        <Pip pose="rest" height={48} />
      </View>
      <View style={styles.buttons}>
        {!over ? (
          <>
            <View style={styles.small}>
              <Button
                title={`-${REST_STEP_SECONDS}s`}
                variant="secondary"
                onPress={() => onAdjust(-REST_STEP_SECONDS)}
                accessibilityLabel={`Shorten rest by ${REST_STEP_SECONDS} seconds`}
              />
            </View>
            <View style={styles.small}>
              <Button
                title={`+${REST_STEP_SECONDS}s`}
                variant="secondary"
                onPress={() => onAdjust(REST_STEP_SECONDS)}
                accessibilityLabel={`Add ${REST_STEP_SECONDS} seconds of rest`}
              />
            </View>
          </>
        ) : null}
        <View style={styles.small}>
          <Button title={over ? 'Dismiss' : 'Skip'} onPress={onDismiss} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
  },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  time: { flex: 1 },
  buttons: { flexDirection: 'row', gap: spacing.sm },
  small: { flex: 1, minWidth: 0 },
});
