import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AnatomyMap } from '@/components/AnatomyMap';
import { Button, Card, Chip, Screen, SegmentedControl, Text } from '@/components/ui';
import {
  dayHighlights,
  hasAnyTraining,
  untrainedMuscles,
  weekHighlights,
  weeklyMuscleCounts,
  type BodySide,
} from '@/features/plan/anatomy';
import { WeekStrip } from '@/features/plan/components/WeekStrip';
import { formatMuscles, formatPrescription } from '@/features/plan/exercises';
import { createSession } from '@/features/sessions/logic';
import { DAY_LABELS, dayKeyFromDate, type DayKey } from '@/lib/dates';
import { MUSCLES, MUSCLE_IDS } from '@/lib/muscles';
import { HISTORY_HREF } from '@/lib/routes';
import { useAuthStore } from '@/store/auth';
import { usePlanStore } from '@/store/plan';
import { selectActiveSession, useSessionStore } from '@/store/session';
import { spacing, useTheme } from '@/theme';

type ViewMode = 'day' | 'week';

const MODE_OPTIONS = [
  { value: 'day', label: 'Day' },
  { value: 'week', label: 'This week' },
] as const;

const SIDE_OPTIONS = [
  { value: 'front', label: 'Front' },
  { value: 'back', label: 'Back' },
] as const;

export default function WorkoutsScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const sex = useAuthStore((s) => s.profile?.sex ?? 'male');
  const plan = usePlanStore((s) => s.plan);
  const loaded = usePlanStore((s) => s.loaded);
  const error = usePlanStore((s) => s.error);

  const uid = useAuthStore((s) => s.user?.uid);
  const active = useSessionStore(selectActiveSession(uid));
  const startSession = useSessionStore((s) => s.start);

  const today = dayKeyFromDate(new Date());
  const [selected, setSelected] = useState<DayKey>(today);
  const [mode, setMode] = useState<ViewMode>('day');
  const [side, setSide] = useState<BodySide>('front');

  const edit = (day: DayKey) => router.push({ pathname: '/workouts/[day]', params: { day } });

  /** Starts a workout from the selected day (or an empty one) and opens it. */
  const startWorkout = (planned: boolean) => {
    if (!uid) return;
    startSession(createSession(uid, selected, planned ? plan[selected] : null, Date.now()));
    router.push('/workouts/session');
  };

  const day = plan[selected];
  const counts = weeklyMuscleCounts(plan);
  const untrained = untrainedMuscles(counts);
  const anyTraining = hasAnyTraining(plan);

  const mapData = mode === 'day' ? dayHighlights(day, side) : weekHighlights(counts, side);
  const mapColors =
    mode === 'day' ? [colors.musclePrimary, colors.muscleSecondary] : colors.muscleHeat;

  const mapLabel =
    mode === 'day'
      ? day && !day.restDay
        ? `${side} view. Highlighted for ${DAY_LABELS[selected].long}.`
        : `${side} view. No muscles targeted on ${DAY_LABELS[selected].long}.`
      : `${side} view. Muscles shaded by how often they are trained this week.`;

  return (
    <Screen>
      <View style={styles.titleRow}>
        <Text variant="title" accessibilityRole="header" style={styles.titleText}>
          Workouts
        </Text>
        <Button title="History" variant="secondary" onPress={() => router.push(HISTORY_HREF)} />
      </View>

      {active ? (
        <Card>
          <Text variant="heading">Workout in progress</Text>
          <Text color="textSecondary">{active.title}</Text>
          <Button title="Resume workout" onPress={() => router.push('/workouts/session')} />
        </Card>
      ) : null}

      <SegmentedControl label="View" options={MODE_OPTIONS} value={mode} onChange={setMode} />

      <WeekStrip plan={plan} selected={selected} today={today} onSelect={setSelected} />

      {error ? (
        <Text color="danger" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}

      <AnatomyMap
        sex={sex}
        side={side}
        data={mapData}
        colors={mapColors}
        accessibilityLabel={mapLabel}
      />
      <SegmentedControl label="Body side" options={SIDE_OPTIONS} value={side} onChange={setSide} />

      {mode === 'day' ? (
        <DayDetails
          loaded={loaded}
          dayKey={selected}
          day={day}
          primaryColor={colors.musclePrimary}
          secondaryColor={colors.muscleSecondary}
          canStart={!active}
          onStart={startWorkout}
          onEdit={() => edit(selected)}
        />
      ) : (
        <Card>
          <Text variant="heading">Weekly coverage</Text>
          {!anyTraining ? (
            <Text color="textSecondary">
              Plan a few training days to see which muscles you hit this week.
            </Text>
          ) : (
            <>
              <View
                style={styles.legend}
                accessibilityLabel="Shade legend: darker means trained more often"
              >
                <Text variant="caption" color="textSecondary">
                  1x
                </Text>
                {colors.muscleHeat.map((shade) => (
                  <View key={shade} style={[styles.swatch, { backgroundColor: shade }]} />
                ))}
                <Text variant="caption" color="textSecondary">
                  4x+
                </Text>
              </View>
              <Text variant="label" color="textSecondary">
                Trained
              </Text>
              <View style={styles.chips}>
                {MUSCLE_IDS.filter((id) => counts[id] > 0).map((id) => (
                  <Chip key={id} label={`${MUSCLES[id].label} ×${counts[id]}`} tone="primary" />
                ))}
              </View>
              <Text variant="label" color="textSecondary">
                Not trained this week
              </Text>
              {untrained.length === 0 ? (
                <Text color="success">Every muscle is covered. Nice.</Text>
              ) : (
                <View style={styles.chips}>
                  {untrained.map((id) => (
                    <Chip key={id} label={MUSCLES[id].label} />
                  ))}
                </View>
              )}
            </>
          )}
        </Card>
      )}
    </Screen>
  );
}

interface DayDetailsProps {
  loaded: boolean;
  dayKey: DayKey;
  day: ReturnType<typeof usePlanStore.getState>['plan'][DayKey];
  primaryColor: string;
  secondaryColor: string;
  /** False while another workout is in progress. */
  canStart: boolean;
  /** `planned` starts from the day's exercises; otherwise an empty workout. */
  onStart: (planned: boolean) => void;
  onEdit: () => void;
}

function DayDetails({
  loaded,
  dayKey,
  day,
  primaryColor,
  secondaryColor,
  canStart,
  onStart,
  onEdit,
}: DayDetailsProps) {
  const long = DAY_LABELS[dayKey].long;

  if (!loaded) {
    return (
      <Card>
        <Text color="textSecondary">Loading your plan...</Text>
      </Card>
    );
  }

  if (!day) {
    return (
      <Card>
        <Text variant="heading">{long}</Text>
        <Text color="textSecondary">Nothing planned yet.</Text>
        <Button title={`Plan ${long}`} onPress={onEdit} />
        {canStart ? (
          <Button title="Start empty workout" variant="secondary" onPress={() => onStart(false)} />
        ) : null}
      </Card>
    );
  }

  if (day.restDay) {
    return (
      <Card>
        <Text variant="heading">{long}: Rest day</Text>
        <Text color="textSecondary">Recovery is part of the plan.</Text>
        <Button title="Edit day" variant="secondary" onPress={onEdit} />
        {canStart ? (
          <Button title="Start empty workout" variant="secondary" onPress={() => onStart(false)} />
        ) : null}
      </Card>
    );
  }

  return (
    <Card>
      <Text variant="heading">
        {long}: {day.title}
      </Text>
      <View style={styles.legend}>
        <View style={[styles.swatch, { backgroundColor: primaryColor }]} />
        <Text variant="caption" color="textSecondary">
          Primary
        </Text>
        <View style={[styles.swatch, { backgroundColor: secondaryColor }]} />
        <Text variant="caption" color="textSecondary">
          Secondary
        </Text>
      </View>
      {day.exercises.map((exercise) => (
        <View key={exercise.id} style={styles.exercise}>
          <Text variant="label">{exercise.name}</Text>
          <Text variant="caption" color="textSecondary">
            {formatPrescription(exercise)} {'·'} {formatMuscles(exercise.primaryMuscles)}
          </Text>
        </View>
      ))}
      {canStart ? <Button title="Start workout" onPress={() => onStart(true)} /> : null}
      <Button title="Edit day" variant="secondary" onPress={onEdit} />
    </Card>
  );
}

const styles = StyleSheet.create({
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  titleText: { flex: 1 },
  legend: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  swatch: { width: 20, height: 20, borderRadius: 4 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  exercise: { gap: 2 },
});
