import { StyleSheet, View } from 'react-native';

import { IconButton, Text } from '@/components/ui';
import { formatClock, formatVolume } from '@/features/sessions/logic';
import { useNow } from '@/lib/useNow';
import { compactTouchTarget, radius, spacing, useTheme } from '@/theme';
import { PressableScale } from '@/components/ui/PressableScale';

export interface SessionHeaderProps {
  title: string;
  startedAt: number;
  setsDone: number;
  setsTotal: number;
  volume: number;
  /** Which exercises are finished, in order. */
  exercises: readonly boolean[];
  onMinimize: () => void;
  onFinish: () => void;
}

/** Elapsed time, in its own component so only it re-renders every second. */
function Elapsed({ startedAt }: { startedAt: number }) {
  const now = useNow();
  return (
    <Text variant="caption" color="textSecondary" accessibilityLabel="Elapsed time">
      {formatClock((now - startedAt) / 1000)}
    </Text>
  );
}

/** Top bar (minimise, title with clock, Finish), the three totals and a dash per exercise. */
export function SessionHeader({
  title,
  startedAt,
  setsDone,
  setsTotal,
  volume,
  exercises,
  onMinimize,
  onFinish,
}: SessionHeaderProps) {
  const { colors } = useTheme();
  const doneCount = exercises.filter(Boolean).length;

  const stat = (label: string, value: string, of?: string) => (
    <View
      style={styles.stat}
      accessible
      accessibilityLabel={`${label}: ${value}${of ? ` of ${of}` : ''}`}
    >
      <Text variant="heading">
        {value}
        {of ? <Text variant="caption" color="textSecondary">{` / ${of}`}</Text> : null}
      </Text>
      <Text variant="eyebrow" color="textSecondary">
        {label}
      </Text>
    </View>
  );

  return (
    <View style={styles.wrap}>
      <View style={styles.top}>
        <IconButton icon="down" label="Minimise workout" onPress={onMinimize} />
        <View style={styles.title}>
          <Text variant="label" numberOfLines={1} accessibilityRole="header">
            {title}
          </Text>
          <Elapsed startedAt={startedAt} />
        </View>
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel="Finish workout"
          onPress={onFinish}
          style={[styles.finish, { backgroundColor: colors.primary }]}
        >
          <Text variant="label" style={{ color: colors.onPrimary }}>
            Finish
          </Text>
        </PressableScale>
      </View>

      <View style={styles.stats}>
        {stat('Sets', String(setsDone), String(setsTotal))}
        {stat('Volume', formatVolume(volume))}
        {stat('Exercises', String(doneCount), String(exercises.length))}
      </View>

      <View style={styles.segments} accessibilityElementsHidden importantForAccessibility="no">
        {exercises.map((done, i) => (
          <View
            key={i}
            style={[styles.segment, { backgroundColor: done ? colors.primary : colors.border }]}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.md },
  top: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  title: { flex: 1, minWidth: 0, alignItems: 'center' },
  finish: {
    minHeight: compactTouchTarget,
    paddingHorizontal: spacing.xl,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stats: { flexDirection: 'row', gap: spacing.md },
  stat: { flex: 1, gap: 2 },
  segments: { flexDirection: 'row', gap: 4 },
  segment: { flex: 1, height: 4, borderRadius: 2 },
});
