import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { Pip } from '@/components/Pip';
import { Button, Card, Glyph, ModalSheet, Skeleton, Text } from '@/components/ui';
import { estimatedMinutes, type TodayState } from '@/features/home/today';
import { formatMuscles, formatPrescription } from '@/features/plan/exercises';
import { formatDuration, formatVolume } from '@/features/sessions/logic';
import { DAY_LABELS, type DayKey } from '@/lib/dates';
import { MUSCLES, MUSCLE_GROUPS } from '@/lib/muscles';
import type { PlanDay } from '@/lib/schemas';
import { featurePanel, minTouchTarget, radius, spacing, useTheme } from '@/theme';
import { PressableScale } from '@/components/ui/PressableScale';

export interface TodayCardProps {
  state: TodayState;
  today: DayKey;
  onStart: () => void;
  onStartEmpty: () => void;
  onResume: () => void;
  onPlan: () => void;
  onViewSession: (id: string) => void;
}

/** The lime panel with the brand's concentric rings behind its content. */
export function TodayPanel({ children }: { children: ReactNode }) {
  return (
    <Card feature style={styles.feature}>
      <View
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={styles.rings}
      >
        <Svg width={290} height={290}>
          {[17, 43, 69, 95, 121, 142].map((r) => (
            <Circle
              key={r}
              cx={145}
              cy={145}
              r={r}
              fill="none"
              stroke={featurePanel.textSecondary}
              strokeOpacity={0.14}
              strokeWidth={2}
            />
          ))}
        </Svg>
      </View>
      {children}
    </Card>
  );
}

/** Text on the lime panel. */
function OnFeature({
  children,
  variant = 'body',
  secondary = false,
  big = false,
}: {
  children: ReactNode;
  variant?: 'display' | 'title' | 'body' | 'eyebrow';
  secondary?: boolean;
  /** The hero-size workout name. */
  big?: boolean;
}) {
  return (
    <Text
      variant={variant}
      style={[
        { color: secondary ? featurePanel.textSecondary : featurePanel.text },
        big && styles.bigTitle,
      ]}
      accessibilityRole={variant === 'display' || variant === 'title' ? 'header' : undefined}
    >
      {children}
    </Text>
  );
}

/** The muscle groups a day works, biggest first, for the tags under the title. */
function dayTags(day: PlanDay): string[] {
  const seen = new Set<string>();
  for (const exercise of day.exercises) {
    for (const id of exercise.primaryMuscles) seen.add(MUSCLES[id].group);
  }
  return MUSCLE_GROUPS.filter((g) => seen.has(g.id)).map((g) => g.label);
}

/** What the day looks like before you commit: every exercise with sets, reps and muscles. */
function PreviewSheet({
  day,
  visible,
  onClose,
  onStart,
}: {
  day: PlanDay;
  visible: boolean;
  onClose: () => void;
  onStart: () => void;
}) {
  const { colors } = useTheme();
  return (
    <ModalSheet visible={visible} title={day.title} onClose={onClose}>
      <View>
        {day.exercises.map((exercise, i) => (
          <View
            key={exercise.id}
            accessible
            accessibilityLabel={`${exercise.name}. ${formatPrescription(exercise)}. ${formatMuscles(exercise.primaryMuscles)}`}
            style={[
              styles.previewRow,
              i > 0 && { borderTopColor: colors.border, borderTopWidth: 1 },
            ]}
          >
            <View style={styles.previewText}>
              <Text variant="label">{exercise.name}</Text>
              <Text variant="caption" color="textSecondary">
                {formatMuscles(exercise.primaryMuscles)}
              </Text>
            </View>
            <Text variant="label">{formatPrescription(exercise)}</Text>
          </View>
        ))}
      </View>
      <Button
        title="Start workout"
        onPress={() => {
          onClose();
          onStart();
        }}
      />
    </ModalSheet>
  );
}

/**
 * Today: the one card that tells you what to do next. A workout to do or resume
 * is the lime feature panel with Pip; everything else is a quiet card.
 */
export function TodayCard({
  state,
  today,
  onStart,
  onStartEmpty,
  onResume,
  onPlan,
  onViewSession,
}: TodayCardProps) {
  const { colors } = useTheme();
  const [previewing, setPreviewing] = useState(false);
  const label = DAY_LABELS[today].long;
  const eyebrow = `Today · ${label}`;

  switch (state.kind) {
    case 'loading':
      return (
        <Card accessible accessibilityRole="progressbar" accessibilityLabel="Loading your plan">
          <Text variant="eyebrow" color="textSecondary">
            {eyebrow}
          </Text>
          <Skeleton width="60%" height={24} />
          <Skeleton />
        </Card>
      );

    case 'active':
      return (
        <TodayPanel>
          <View style={styles.hero}>
            <View style={styles.heroText}>
              <OnFeature variant="eyebrow" secondary>
                {eyebrow}
              </OnFeature>
              <OnFeature variant="title">Workout in progress</OnFeature>
              <OnFeature secondary>{state.title}</OnFeature>
            </View>
            <Pip pose="ready" height={112} />
          </View>
          <Button title="Resume workout" variant="inverse" onPress={onResume} />
        </TodayPanel>
      );

    case 'done': {
      const { session } = state;
      return (
        <Card>
          <View style={styles.hero}>
            <View style={styles.heroText}>
              <Text variant="eyebrow" color="textSecondary">
                {eyebrow}
              </Text>
              <Text variant="title" color="success" accessibilityRole="header">
                Done for today
              </Text>
              <Text color="textSecondary">
                {session.title}
                {session.xpEarned > 0 ? ` · +${session.xpEarned} XP` : ''}
              </Text>
            </View>
            <Pip pose="celebrate" height={88} />
          </View>
          <View style={styles.statRow}>
            {[
              ['Time', formatDuration((session.endedAt - session.startedAt) / 1000)],
              ['Sets', String(session.totalSets)],
              ['Volume', formatVolume(session.totalVolume)],
            ].map(([name, value]) => (
              <View
                key={name}
                accessible
                accessibilityLabel={`${name}: ${value}`}
                style={[styles.stat, { backgroundColor: colors.surfaceAlt }]}
              >
                <Text variant="label" numberOfLines={1} adjustsFontSizeToFit>
                  {value}
                </Text>
                <Text variant="eyebrow" color="textSecondary" style={styles.statLabel}>
                  {name}
                </Text>
              </View>
            ))}
          </View>
          <Button
            title="View workout"
            variant="secondary"
            onPress={() => onViewSession(session.id)}
          />
        </Card>
      );
    }

    case 'training': {
      const { day } = state;
      const sets = day.exercises.reduce((sum, e) => sum + e.sets, 0);
      const tags = dayTags(day);
      return (
        <TodayPanel>
          <View style={styles.pipCorner} pointerEvents="none">
            <Pip pose="ready" height={150} />
          </View>
          <View style={styles.heroCopy}>
            <OnFeature variant="eyebrow" secondary>
              {eyebrow}
            </OnFeature>
            <OnFeature variant="display" big>
              {day.title}
            </OnFeature>
            <OnFeature secondary>
              {day.exercises.length} {day.exercises.length === 1 ? 'exercise' : 'exercises'} {'·'}{' '}
              {sets} {sets === 1 ? 'set' : 'sets'} {'·'} ~{estimatedMinutes(sets)} min
            </OnFeature>
            <View style={styles.tags}>
              {tags.slice(0, 3).map((tag) => (
                <View key={tag} style={styles.tag}>
                  <Text variant="caption" style={styles.tagText}>
                    {tag}
                  </Text>
                </View>
              ))}
              {tags.length > 3 ? (
                <View style={styles.tag}>
                  <Text variant="caption" style={styles.tagText}>{`+${tags.length - 3}`}</Text>
                </View>
              ) : null}
            </View>
          </View>
          <View style={styles.cta}>
            <View style={styles.ctaMain}>
              <Button title="Start workout" variant="inverse" onPress={onStart} />
            </View>
            <PressableScale
              accessibilityRole="button"
              accessibilityLabel="Preview exercises"
              onPress={() => setPreviewing(true)}
              style={({ pressed }) => [styles.preview, pressed && styles.pressed]}
            >
              <Glyph name="list" size={22} color={featurePanel.text} />
            </PressableScale>
          </View>
          <PreviewSheet
            day={day}
            visible={previewing}
            onClose={() => setPreviewing(false)}
            onStart={onStart}
          />
        </TodayPanel>
      );
    }

    case 'rest':
      return (
        <Card>
          <View style={styles.hero}>
            <View style={styles.heroText}>
              <Text variant="eyebrow" color="textSecondary">
                {eyebrow}
              </Text>
              <Text variant="title" accessibilityRole="header">
                Rest day
              </Text>
              <Text color="textSecondary">Recovery is part of the plan. See you tomorrow.</Text>
            </View>
            <Pip pose="rest" height={104} />
          </View>
          <Button title="Start a workout anyway" variant="secondary" onPress={onStartEmpty} />
        </Card>
      );

    case 'unplanned':
      return (
        <Card>
          <Text variant="eyebrow" color="textSecondary">
            {eyebrow}
          </Text>
          <Text variant="title" accessibilityRole="header">
            Nothing planned
          </Text>
          <Text color="textSecondary">Plan {label} or just start logging.</Text>
          <Button title={`Plan ${label}`} onPress={onPlan} />
          <Button title="Start empty workout" variant="secondary" onPress={onStartEmpty} />
        </Card>
      );
  }
}

const styles = StyleSheet.create({
  feature: { gap: spacing.md, overflow: 'hidden', padding: spacing.xl - 4 },
  rings: { position: 'absolute', right: -90, top: -100 },
  hero: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  heroText: { flex: 1, gap: spacing.xs },
  /** Leaves the right third free for Pip. */
  heroCopy: { gap: spacing.xs, paddingRight: '34%', minHeight: 150 },
  pipCorner: { position: 'absolute', right: spacing.sm, top: spacing.sm },
  bigTitle: { fontSize: 42, lineHeight: 46, letterSpacing: -1 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs + 2, marginTop: spacing.sm },
  tag: {
    paddingHorizontal: spacing.md - 2,
    paddingVertical: 4,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(23, 33, 13, 0.09)',
  },
  tagText: { color: featurePanel.text, fontWeight: '700' },
  cta: { flexDirection: 'row', gap: spacing.sm + 2 },
  ctaMain: { flex: 1 },
  preview: {
    width: minTouchTarget + 4,
    minHeight: minTouchTarget + 4,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: 'rgba(23, 33, 13, 0.28)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.7 },
  statRow: { flexDirection: 'row', gap: spacing.sm },
  stat: { flex: 1, padding: spacing.md - 2, borderRadius: radius.md, gap: 2 },
  statLabel: { fontSize: 10, letterSpacing: 0.5 },
  previewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingVertical: spacing.md,
  },
  previewText: { flex: 1, gap: 2 },
});
