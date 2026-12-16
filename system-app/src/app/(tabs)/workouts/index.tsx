import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';

import { AnatomyMap } from '@/components/AnatomyMap';
import { Pip } from '@/components/Pip';
import {
  Button,
  Card,
  Chip,
  LoadingCard,
  Screen,
  ScreenHeader,
  SegmentedControl,
  Text,
} from '@/components/ui';
import {
  dayHighlights,
  hasAnyTraining,
  untrainedMuscles,
  weekHighlights,
  weeklyMuscleCounts,
  type BodySide,
} from '@/features/plan/anatomy';
import { ScreenScrollContext, useScrollKeeper } from '@/components/ui/Screen';
import { WeekStrip } from '@/features/plan/components/WeekStrip';
import { formatMuscles, formatPrescription } from '@/features/plan/exercises';
import { useStartWorkout } from '@/features/sessions/useStartWorkout';
import { DAY_LABELS, dayKeyFromDate, type DayKey } from '@/lib/dates';
import { MUSCLES, MUSCLE_IDS, type MuscleId } from '@/lib/muscles';
import { HISTORY_HREF } from '@/lib/routes';
import type { PlanExercise } from '@/lib/schemas';
import { useInfiniteList } from '@/lib/useInfiniteList';
import { useAuthStore } from '@/store/auth';
import { usePlanStore } from '@/store/plan';
import { featurePanel, radius, spacing, useTheme } from '@/theme';

type ViewMode = 'day' | 'week';

/** Exercises of a day revealed at a time as its list scrolls. */
const EXERCISES_PER_BATCH = 8;
/** The exercise list is a fixed-height box that scrolls inside the screen. */
const EXERCISE_LIST_HEIGHT = 360;
/** Start the next batch this close (dp) to the end of that box. */
const EXERCISE_LIST_LOAD_DISTANCE = 120;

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
  const { width } = useWindowDimensions();
  const sex = useAuthStore((s) => s.profile?.sex ?? 'male');
  const plan = usePlanStore((s) => s.plan);
  const loaded = usePlanStore((s) => s.loaded);
  const error = usePlanStore((s) => s.error);

  const { active, start, resume } = useStartWorkout();

  const today = dayKeyFromDate(new Date());
  const [selected, setSelected] = useState<DayKey>(today);
  const [mode, setMode] = useState<ViewMode>('day');
  const [side, setSide] = useState<BodySide>('front');

  const edit = (day: DayKey) => router.push({ pathname: '/workouts/[day]', params: { day } });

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

  const dayName = DAY_LABELS[selected].long;
  const targeted = day && !day.restDay ? day : null;
  const primary = [...new Set(targeted?.exercises.flatMap((e) => e.primaryMuscles) ?? [])];
  const secondary = [
    ...new Set(targeted?.exercises.flatMap((e) => e.secondaryMuscles) ?? []),
  ].filter((id) => !primary.includes(id));

  return (
    <Screen>
      <View style={styles.titleRow}>
        <View style={styles.titleText}>
          <ScreenHeader eyebrow="Training plan" title="Workouts" />
        </View>
        <Button title="History" variant="secondary" onPress={() => router.push(HISTORY_HREF)} />
      </View>

      {active ? (
        <Card feature style={styles.activeCard}>
          <View style={styles.activeRow}>
            <View style={styles.activeText}>
              <Text variant="eyebrow" style={{ color: featurePanel.textSecondary }}>
                In progress
              </Text>
              <Text variant="title" style={{ color: featurePanel.text }} accessibilityRole="header">
                Workout in progress
              </Text>
              <Text style={{ color: featurePanel.textSecondary }}>{active.title}</Text>
            </View>
            <Pip pose="ready" height={96} />
          </View>
          <Button title="Resume workout" variant="inverse" onPress={resume} />
        </Card>
      ) : null}

      <SegmentedControl label="View" options={MODE_OPTIONS} value={mode} onChange={setMode} />

      <WeekStrip plan={plan} selected={selected} today={today} onSelect={setSelected} />

      {error ? (
        <Text color="danger" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}

      <Card>
        <Text variant="eyebrow" color="textSecondary">
          {mode === 'day' ? `${dayName} · Muscle focus` : 'Weekly frequency'}
        </Text>
        <Text variant="title" accessibilityRole="header">
          {mode === 'day' ? (targeted?.title ?? dayName) : 'Weekly coverage'}
        </Text>
        <View style={styles.diagram}>
          <AnatomyMap
            sex={sex}
            side={side}
            data={mapData}
            colors={mapColors}
            scale={width < 360 ? 0.68 : 0.8}
            accessibilityLabel={mapLabel}
          />
          <View style={styles.key}>
            {mode === 'day' ? (
              targeted ? (
                <>
                  <MapKey color={colors.musclePrimary} label="Primary" muscles={primary} />
                  {secondary.length > 0 ? (
                    <MapKey color={colors.muscleSecondary} label="Secondary" muscles={secondary} />
                  ) : null}
                </>
              ) : (
                <Text color="textSecondary">No muscles targeted.</Text>
              )
            ) : (
              <>
                <Text variant="eyebrow" color="textSecondary">
                  Training days
                </Text>
                <View
                  style={styles.legend}
                  accessibilityLabel="Shade legend: darker means trained on more days"
                >
                  <Text variant="caption" color="textSecondary">
                    1
                  </Text>
                  {colors.muscleHeat.map((shade) => (
                    <View key={shade} style={[styles.swatch, { backgroundColor: shade }]} />
                  ))}
                  <Text variant="caption" color="textSecondary">
                    4+
                  </Text>
                </View>
                <Text variant="caption" color="textSecondary">
                  Darker means trained on more days.
                </Text>
              </>
            )}
          </View>
        </View>
        <SegmentedControl
          label="Body side"
          options={SIDE_OPTIONS}
          value={side}
          onChange={setSide}
        />
      </Card>

      {mode === 'day' ? (
        <DayDetails
          loaded={loaded}
          dayKey={selected}
          day={day}
          canStart={!active}
          onStart={(planned) => start(selected, planned)}
          onEdit={() => edit(selected)}
        />
      ) : (
        <View style={styles.section}>
          <Text variant="heading" accessibilityRole="header">
            Coverage
          </Text>
          {!anyTraining ? (
            <Card>
              <Text color="textSecondary">
                Plan a few training days to see which muscles you hit this week.
              </Text>
            </Card>
          ) : (
            <Card>
              <Text variant="eyebrow" color="textSecondary">
                Trained
              </Text>
              <View style={styles.chips}>
                {MUSCLE_IDS.filter((id) => counts[id] > 0).map((id) => (
                  <Chip key={id} label={`${MUSCLES[id].label} ×${counts[id]}`} tone="primary" />
                ))}
              </View>
              <Text variant="eyebrow" color="textSecondary">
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
            </Card>
          )}
        </View>
      )}
    </Screen>
  );
}

/** A colour swatch with its name, then the muscles in words (colour is never the only cue). */
function MapKey({ color, label, muscles }: { color: string; label: string; muscles: MuscleId[] }) {
  return (
    <View style={styles.keyEntry}>
      <View style={styles.legend}>
        <View style={[styles.swatch, { backgroundColor: color }]} />
        <Text variant="caption" color="textSecondary">
          {label}
        </Text>
      </View>
      <Text variant="label">{muscles.map((id) => MUSCLES[id].label).join(', ')}</Text>
    </View>
  );
}

interface DayDetailsProps {
  loaded: boolean;
  dayKey: DayKey;
  day: ReturnType<typeof usePlanStore.getState>['plan'][DayKey];
  /** False while another workout is in progress. */
  canStart: boolean;
  /** `planned` starts from the day's exercises; otherwise an empty workout. */
  onStart: (planned: boolean) => void;
  onEdit: () => void;
}

function DayDetails({ loaded, dayKey, day, canStart, onStart, onEdit }: DayDetailsProps) {
  const long = DAY_LABELS[dayKey].long;

  if (!loaded) {
    return <LoadingCard label="Loading your plan" />;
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
        <View style={styles.activeRow}>
          <View style={styles.activeText}>
            <Text variant="heading">{long}: Rest day</Text>
            <Text color="textSecondary">Recovery is part of the plan.</Text>
          </View>
          <Pip pose="rest" height={88} />
        </View>
        <Button title="Edit day" variant="secondary" onPress={onEdit} />
        {canStart ? (
          <Button title="Start empty workout" variant="secondary" onPress={() => onStart(false)} />
        ) : null}
      </Card>
    );
  }

  return (
    <View style={styles.section}>
      <Text variant="heading" accessibilityRole="header">
        Exercises
      </Text>
      <ExerciseLines exercises={day.exercises} />
      {canStart ? <Button title="Start workout" onPress={() => onStart(true)} /> : null}
      <Button title="Edit day" variant="secondary" onPress={onEdit} />
    </View>
  );
}

/**
 * The day's exercises in a fixed-height box. The box scrolls on its own and loads the next
 * batch as it nears its end; the rest of the screen keeps its length.
 */
function ExerciseLines({ exercises }: { exercises: PlanExercise[] }) {
  const { colors } = useTheme();
  const { ref, api, scrollProps } = useScrollKeeper();
  return (
    <ScreenScrollContext.Provider value={api}>
      <ScrollView
        ref={ref}
        nestedScrollEnabled
        style={[styles.exerciseBox, { borderColor: colors.border }]}
        accessibilityLabel={`Exercises, ${exercises.length} in total`}
        {...scrollProps}
      >
        <ExerciseBatch exercises={exercises} />
      </ScrollView>
    </ScreenScrollContext.Provider>
  );
}

function ExerciseBatch({ exercises }: { exercises: PlanExercise[] }) {
  const list = useInfiniteList(exercises, EXERCISES_PER_BATCH, EXERCISE_LIST_LOAD_DISTANCE);
  return (
    <View>
      {list.visible.map((exercise, index) => (
        <ExerciseLine
          key={exercise.id}
          title={exercise.name}
          detail={`${formatPrescription(exercise)} · ${formatMuscles(exercise.primaryMuscles)}`}
          last={!list.hasMore && index === list.visible.length - 1}
        />
      ))}
    </View>
  );
}

function ExerciseLine({ title, detail, last }: { title: string; detail: string; last: boolean }) {
  const { colors } = useTheme();
  return (
    <View
      accessible
      accessibilityLabel={`${title}. ${detail}`}
      style={[styles.line, !last && { borderBottomColor: colors.border, borderBottomWidth: 1 }]}
    >
      <Text variant="label">{title}</Text>
      <Text variant="caption" color="textSecondary">
        {detail}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  titleRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  titleText: { flex: 1 },
  activeCard: { gap: spacing.md },
  activeRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  activeText: { flex: 1, gap: spacing.xs },
  diagram: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-around',
    gap: spacing.md,
  },
  key: { flexShrink: 1, flexGrow: 1, flexBasis: 110, gap: spacing.md },
  keyEntry: { gap: spacing.xs },
  legend: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  swatch: { width: 14, height: 14, borderRadius: 4 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  section: { gap: spacing.md },
  exerciseBox: {
    maxHeight: EXERCISE_LIST_HEIGHT,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
  },
  line: { paddingVertical: spacing.md, gap: 2 },
});
