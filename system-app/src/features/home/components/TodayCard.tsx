import { StyleSheet, View } from 'react-native';

import { Button, Card, Chip, Skeleton, Text } from '@/components/ui';
import type { TodayState } from '@/features/home/today';
import { formatMuscles } from '@/features/plan/exercises';
import { formatDuration, formatVolume } from '@/features/sessions/logic';
import { DAY_LABELS, type DayKey } from '@/lib/dates';
import type { MuscleId } from '@/lib/muscles';
import { spacing } from '@/theme';

export interface TodayCardProps {
  state: TodayState;
  today: DayKey;
  onStart: () => void;
  onStartEmpty: () => void;
  onResume: () => void;
  onPlan: () => void;
  onViewSession: (id: string) => void;
}

/** Today's plan with a Start button, or the rest-day / already-trained message. */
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

  switch (state.kind) {
    case 'loading':
      return (
        <Card accessible accessibilityRole="progressbar" accessibilityLabel="Loading your plan">
          <Text variant="label" color="textSecondary">
            Today · {label}
          </Text>
          <Skeleton width="60%" height={24} />
          <Skeleton />
        </Card>
      );

    case 'active':
      return (
        <Card>
          <Text variant="label" color="textSecondary">
            Today · {label}
          </Text>
          <Text variant="title">Workout in progress</Text>
          <Text color="textSecondary">{state.title}</Text>
          <Button title="Resume workout" onPress={onResume} />
        </Card>
      );

    case 'done': {
      const { session } = state;
      return (
        <Card>
          <Text variant="label" color="textSecondary">
            Today · {label}
          </Text>
          <Text variant="title" color="success">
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
        <Card>
          <Text variant="label" color="textSecondary">
            Today · {label}
          </Text>
          <Text variant="title">{day.title}</Text>
          <Text color="textSecondary">
            {day.exercises.length} {day.exercises.length === 1 ? 'exercise' : 'exercises'} {'·'}{' '}
            {sets} {sets === 1 ? 'set' : 'sets'}
          </Text>
          <View style={styles.chips}>
            {muscles.slice(0, 4).map((id) => (
              <Chip key={id} label={formatMuscles([id])} tone="primary" />
            ))}
            {muscles.length > 4 ? <Chip label={`+${muscles.length - 4}`} /> : null}
          </View>
          <Button title="Start workout" onPress={onStart} />
        </Card>
      );
    }

    case 'rest':
      return (
        <Card>
          <Text variant="label" color="textSecondary">
            Today · {label}
          </Text>
          <Text variant="title">Rest day</Text>
          <Text color="textSecondary">Recovery is part of the plan. See you tomorrow.</Text>
          <Button title="Start a workout anyway" variant="secondary" onPress={onStartEmpty} />
        </Card>
      );

    case 'unplanned':
      return (
        <Card>
          <Text variant="label" color="textSecondary">
            Today · {label}
          </Text>
          <Text variant="title">Nothing planned</Text>
          <Text color="textSecondary">Plan {label} or just start logging.</Text>
          <Button title={`Plan ${label}`} onPress={onPlan} />
          <Button title="Start empty workout" variant="secondary" onPress={onStartEmpty} />
        </Card>
      );
  }
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
