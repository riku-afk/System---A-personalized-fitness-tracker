import { useEffect, useRef } from 'react';
import { AccessibilityInfo, StyleSheet, Vibration, View } from 'react-native';

import { Ring, Text } from '@/components/ui';
import { PressableScale } from '@/components/ui/PressableScale';
import { RiseIn } from '@/components/ui/RiseIn';
import {
  DEFAULT_REST_SECONDS,
  REST_STEP_SECONDS,
  formatClock,
  restRemainingSeconds,
  type ActiveSession,
} from '@/features/sessions/logic';
import { haptics } from '@/lib/haptics';
import { useNow } from '@/lib/useNow';
import { compactTouchTarget, radius, spacing, useTheme } from '@/theme';
import { motion } from '@/theme/motion';

export interface RestBarProps {
  session: ActiveSession;
  /** "Next: set 3": what the rest is for. */
  nextLabel: string;
  /** The rest the user's setting starts with, which the ring counts down from. */
  restSeconds?: number;
  onAdjust: (deltaSeconds: number) => void;
  onDismiss: () => void;
}

/** Countdown docked under the list after a set is ticked. Buzzes once when the rest ends. */
export function RestBar({
  session,
  nextLabel,
  restSeconds = DEFAULT_REST_SECONDS,
  onAdjust,
  onDismiss,
}: RestBarProps) {
  const { colors } = useTheme();
  const now = useNow();
  const remaining = restRemainingSeconds(session, now);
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
    <RiseIn
      rise={motion.rest.rise}
      ms={motion.rest.ms}
      style={[styles.bar, { backgroundColor: colors.surfaceAlt, borderColor: colors.borderStrong }]}
    >
      <Ring
        size={52}
        stroke={5}
        fraction={over ? 1 : Math.min(1, remaining / restSeconds)}
        color={over ? colors.success : colors.primary}
        trackColor={colors.border}
        accessible
        accessibilityLabel={over ? 'Rest over' : `${remaining} seconds of rest left`}
      >
        <Text variant="caption" style={styles.clock}>
          {over ? 'Go' : formatClock(remaining)}
        </Text>
      </Ring>
      <View style={styles.text}>
        <Text variant="eyebrow" color="textSecondary">
          {over ? 'Rest over' : 'Rest'}
        </Text>
        <Text variant="label" numberOfLines={1}>
          {nextLabel}
        </Text>
      </View>
      {!over ? (
        <>
          <PressableScale
            accessibilityRole="button"
            accessibilityLabel={`Shorten rest by ${REST_STEP_SECONDS} seconds`}
            onPress={() => {
              haptics.tap();
              onAdjust(-REST_STEP_SECONDS);
            }}
            style={[styles.adjust, { backgroundColor: colors.surface }]}
          >
            <Text variant="label">{`−${REST_STEP_SECONDS}`}</Text>
          </PressableScale>
          <PressableScale
            accessibilityRole="button"
            accessibilityLabel={`Add ${REST_STEP_SECONDS} seconds of rest`}
            onPress={() => {
              haptics.tap();
              onAdjust(REST_STEP_SECONDS);
            }}
            style={[styles.adjust, { backgroundColor: colors.surface }]}
          >
            <Text variant="label">{`+${REST_STEP_SECONDS}`}</Text>
          </PressableScale>
        </>
      ) : null}
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel={over ? 'Dismiss' : 'Skip'}
        onPress={onDismiss}
        style={[styles.skip, { backgroundColor: colors.primary }]}
      >
        <Text variant="label" style={{ color: colors.onPrimary }}>
          {over ? 'Dismiss' : 'Skip'}
        </Text>
      </PressableScale>
    </RiseIn>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.sm,
    paddingRight: spacing.md,
    borderRadius: radius.card,
    borderWidth: 1,
  },
  clock: { fontWeight: '800', fontSize: 13 },
  text: { flex: 1, minWidth: 0, gap: 1 },
  adjust: {
    minHeight: compactTouchTarget,
    minWidth: 44,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  skip: {
    minHeight: compactTouchTarget,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
