import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { Pip } from '@/components/Pip';
import { Button, Card, Chip, Skeleton, Text } from '@/components/ui';
import type { TodayState } from '@/features/home/today';
import { formatMuscles } from '@/features/plan/exercises';
import { formatDuration, formatVolume } from '@/features/sessions/logic';
import { DAY_LABELS, type DayKey } from '@/lib/dates';
import type { MuscleId } from '@/lib/muscles';
import { featurePanel, spacing } from '@/theme';

export interface TodayCardProps {
  state: TodayState;
  today: DayKey;
  onStart: () => void;
  onStartEmpty: () => void;
  onResume: () => void;
  onPlan: () => void;
  onViewSession: (id: string) => void;
}

export function TodayPanel({ children }: { children: ReactNode }) {
  return (
    <Card feature style={styles.feature}>
      <View
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={styles.rings}
      >
        <Svg width={270} height={270} accessible={false}>
          {[17, 43, 69, 95, 121].map((r) => (
            <Circle
              key={r}
              cx={135}
              cy={135}
              r={r}
              fill="none"
              stroke={featurePanel.textSecondary}
              strokeOpacity={0.12}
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
}: {
  children: React.ReactNode;
  variant?: 'display' | 'title' | 'body' | 'eyebrow';
  secondary?: boolean;
}) {
  return (
    <Text
      variant={variant}
      style={{ color: secondary ? featurePanel.textSecondary : featurePanel.text }}
      accessibilityRole={variant === 'display' || variant === 'title' ? 'header' : undefined}
    >
      {children}
    </Text>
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
          <Text variant="eyebrow" color="textSecondary">
            {eyebrow}
          </Text>
          <Text variant="title" color="success" accessibilityRole="header">
            Done for today
          </Text>
          <Text color="textSecondary">
            {session.title} {'·'} {formatDuration((session.endedAt - session.startedAt) / 1000)}{' '}
            {'·'} {session.totalSets} {session.totalSets === 1 ? 'set' : 'sets'} {'·'}{' '}
            {formatVolume(session.totalVolume)}
          </Text>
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
      const muscles = [...new Set(day.exercises.flatMap((e) => e.primaryMuscles))] as MuscleId[];
      return (
        <TodayPanel>
          <View style={styles.hero}>
            <View style={styles.heroText}>
              <OnFeature variant="eyebrow" secondary>
                {eyebrow}
              </OnFeature>
              <OnFeature variant="title">{day.title}</OnFeature>
              <OnFeature secondary>
                {day.exercises.length} {day.exercises.length === 1 ? 'exercise' : 'exercises'} {'·'}{' '}
                {sets} {sets === 1 ? 'set' : 'sets'}
              </OnFeature>
            </View>
            <Pip pose="ready" height={122} />
          </View>
          <View style={styles.chips}>
            {muscles.slice(0, 4).map((id) => (
              <Chip key={id} label={formatMuscles([id])} tone="primary" />
            ))}
            {muscles.length > 4 ? <Chip label={`+${muscles.length - 4}`} /> : null}
          </View>
          <Button title="Start workout" variant="inverse" onPress={onStart} />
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
  feature: { gap: spacing.md, overflow: 'hidden' },
  rings: { position: 'absolute', right: -70, top: -95 },
  hero: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  heroText: { flex: 1, gap: spacing.xs },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
