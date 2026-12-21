import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';

import { AnatomyMap } from '@/components/AnatomyMap';
import { Pip } from '@/components/Pip';
import { InfiniteBox } from '@/components/ui/InfiniteBox';
import {
  Button,
  Card,
  Chip,
  Glyph,
  IconButton,
  LoadingCard,
  ModalSheet,
  Screen,
  ScreenHeader,
  SegmentedControl,
  Text,
} from '@/components/ui';
import {
  dayHighlights,
  untrainedMuscles,
  weekHighlights,
  weeklyMuscleCounts,
  type BodySide,
} from '@/features/plan/anatomy';
import { WeekStrip, weekDates } from '@/features/plan/components/WeekStrip';
import { estimatedMinutes } from '@/features/home/today';
import { useStartWorkout } from '@/features/sessions/useStartWorkout';
import { DAY_LABELS, dayKeyFromDate, type DayKey } from '@/lib/dates';
import { MUSCLES, MUSCLE_GROUPS, MUSCLE_IDS, type MuscleId } from '@/lib/muscles';
import { HISTORY_HREF } from '@/lib/routes';
import { useAuthStore } from '@/store/auth';
import { usePlanStore } from '@/store/plan';
import { radius, spacing, useTheme } from '@/theme';
import { PressableScale } from '@/components/ui/PressableScale';

const SIDE_OPTIONS = [
  { value: 'front', label: 'Front' },
  { value: 'back', label: 'Back' },
] as const;

/** The exercise list shows this many rows, and reveals this many more each time it is scrolled to the end. */
const EXERCISES_PER_BATCH = 5;
/** Height of one row of the list, so the box is exactly five rows tall. */
const EXERCISE_ROW_HEIGHT = 72;
const EXERCISE_LIST_HEIGHT = EXERCISES_PER_BATCH * EXERCISE_ROW_HEIGHT;
const EXERCISE_LOAD_DISTANCE = EXERCISE_ROW_HEIGHT;

type PlannedDay = ReturnType<typeof usePlanStore.getState>['plan'][DayKey];

export default function WorkoutsScreen() {
  const router = useRouter();
  const plan = usePlanStore((s) => s.plan);
  const loaded = usePlanStore((s) => s.loaded);
  const error = usePlanStore((s) => s.error);

  const { active, start, resume } = useStartWorkout();

  const now = useMemo(() => new Date(), []);
  const today = dayKeyFromDate(now);
  const dates = useMemo(() => weekDates(now), [now]);
  const [selected, setSelected] = useState<DayKey>(today);
  const [coverageOpen, setCoverageOpen] = useState(false);

  const edit = (day: DayKey) => router.push({ pathname: '/workouts/[day]', params: { day } });

  return (
    <Screen>
      <View style={styles.titleRow}>
        <View style={styles.titleText}>
          <ScreenHeader eyebrow="Training plan" title="Workouts" />
        </View>
        <IconButton icon="history" label="History" onPress={() => router.push(HISTORY_HREF)} />
      </View>

      <WeekStrip
        plan={plan}
        selected={selected}
        today={today}
        dates={dates}
        onSelect={setSelected}
      />

      {error ? (
        <Text color="danger" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}

      <DayDetails
        loaded={loaded}
        dayKey={selected}
        day={plan[selected]}
        running={active !== null}
        runningTitle={active?.title ?? null}
        onStart={(planned) => start(selected, planned)}
        onResume={resume}
        onEdit={() => edit(selected)}
        onOpenCoverage={() => setCoverageOpen(true)}
      />

      <CoverageSheet visible={coverageOpen} onClose={() => setCoverageOpen(false)} />
    </Screen>
  );
}

interface DayDetailsProps {
  loaded: boolean;
  dayKey: DayKey;
  day: PlannedDay;
  /** Another workout is in progress, so Start becomes Resume. */
  running: boolean;
  runningTitle: string | null;
  /** `planned` starts from the day's exercises; otherwise an empty workout. */
  onStart: (planned: boolean) => void;
  onResume: () => void;
  onEdit: () => void;
  onOpenCoverage: () => void;
}

function DayDetails({
  loaded,
  dayKey,
  day,
  running,
  runningTitle,
  onStart,
  onResume,
  onEdit,
  onOpenCoverage,
}: DayDetailsProps) {
  const long = DAY_LABELS[dayKey].long;

  if (!loaded) {
    return <LoadingCard label="Loading your plan" />;
  }

  const resumeButton = running ? (
    <Button
      title="Resume workout"
      icon="play"
      onPress={onResume}
      accessibilityHint={runningTitle ? `In progress: ${runningTitle}` : undefined}
    />
  ) : null;

  if (!day) {
    return (
      <Card>
        <Text variant="heading">{long}</Text>
        <Text color="textSecondary">Nothing planned yet.</Text>
        {resumeButton}
        <Button
          title={`Plan ${long}`}
          variant={running ? 'secondary' : 'primary'}
          onPress={onEdit}
        />
        {running ? null : (
          <Button title="Start empty workout" variant="secondary" onPress={() => onStart(false)} />
        )}
      </Card>
    );
  }

  if (day.restDay) {
    return (
      <Card>
        <View style={styles.restRow}>
          <View style={styles.restText}>
            <Text variant="heading">{long}: Rest day</Text>
            <Text color="textSecondary">Recovery is part of the plan.</Text>
          </View>
          <Pip pose="rest" height={88} />
        </View>
        {resumeButton}
        <Button title="Edit day" variant="secondary" onPress={onEdit} />
        {running ? null : (
          <Button title="Start empty workout" variant="secondary" onPress={() => onStart(false)} />
        )}
      </Card>
    );
  }

  const sets = day.exercises.reduce((sum, e) => sum + e.sets, 0);
  const primary = [...new Set(day.exercises.flatMap((e) => e.primaryMuscles))];
  const secondary = [...new Set(day.exercises.flatMap((e) => e.secondaryMuscles))].filter(
    (id) => !primary.includes(id),
  );

  return (
    <>
      <View style={styles.dayTop}>
        <View style={styles.dayHead}>
          <View style={styles.dayText}>
            <Text variant="display" style={styles.dayTitle} accessibilityRole="header">
              {`${long} · ${day.title}`}
            </Text>
            <Text color="textSecondary" style={styles.daySummary}>
              {`${day.exercises.length} ${day.exercises.length === 1 ? 'exercise' : 'exercises'} · ${sets} sets · ~${estimatedMinutes(sets)} min`}
            </Text>
          </View>
          <PressableScale
            accessibilityRole="button"
            accessibilityLabel="Edit day"
            onPress={onEdit}
            hitSlop={8}
            style={styles.editLink}
          >
            <Text variant="label" color="primary">
              Edit
            </Text>
          </PressableScale>
        </View>

        {running ? (
          resumeButton
        ) : (
          <Button title="Start workout" icon="play" onPress={() => onStart(true)} />
        )}
      </View>

      <Card style={styles.flush}>
        <InfiniteBox
          variant="plain"
          items={day.exercises}
          keyExtractor={(exercise) => exercise.id}
          batchSize={EXERCISES_PER_BATCH}
          maxHeight={EXERCISE_LIST_HEIGHT}
          loadDistance={EXERCISE_LOAD_DISTANCE}
          accessibilityLabel={`Exercises, ${day.exercises.length} in total`}
          renderItem={(exercise, { index, last }) => (
            <ExerciseLine
              index={index + 1}
              title={exercise.name}
              muscles={[...exercise.primaryMuscles, ...exercise.secondaryMuscles]
                .map((id) => MUSCLES[id].label)
                .join(' · ')}
              sets={`${exercise.sets} × ${exercise.reps}`}
              weight={exercise.targetWeight ? `${exercise.targetWeight} kg` : null}
              last={last}
            />
          )}
        />
      </Card>

      <MuscleFocus
        dayKey={dayKey}
        day={day}
        primary={primary}
        secondary={secondary}
        onOpenCoverage={onOpenCoverage}
      />
    </>
  );
}

function ExerciseLine({
  index,
  title,
  muscles,
  sets,
  weight,
  last,
}: {
  index: number;
  title: string;
  muscles: string;
  /** "4 × 8": sets by reps. */
  sets: string;
  /** "60 kg", or null for bodyweight work. */
  weight: string | null;
  last: boolean;
}) {
  const { colors } = useTheme();
  return (
    <View
      accessible
      accessibilityLabel={`${title}. ${sets}${weight ? ` · ${weight}` : ''} · ${muscles}`}
      style={[styles.line, !last && { borderBottomColor: colors.border, borderBottomWidth: 1 }]}
    >
      <Text variant="eyebrow" color="textSecondary" style={styles.lineIndex}>
        {String(index).padStart(2, '0')}
      </Text>
      <View style={styles.lineText}>
        <Text style={styles.lineTitle}>{title}</Text>
        <Text variant="caption" color="textSecondary" style={styles.lineMuscles}>
          {muscles}
        </Text>
      </View>
      <View style={styles.lineRx}>
        <Text style={styles.lineSets}>{sets}</Text>
        <Text variant="caption" color="textSecondary" style={styles.lineUnit}>
          {weight ?? 'sets × reps'}
        </Text>
      </View>
    </View>
  );
}

function MuscleFocus({
  dayKey,
  day,
  primary,
  secondary,
  onOpenCoverage,
}: {
  dayKey: DayKey;
  day: NonNullable<PlannedDay>;
  primary: MuscleId[];
  secondary: MuscleId[];
  onOpenCoverage: () => void;
}) {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const sex = useAuthStore((s) => s.profile?.sex ?? 'male');
  const [side, setSide] = useState<BodySide>('front');

  return (
    <Card>
      <View style={styles.focusHead}>
        <Text variant="heading" accessibilityRole="header">
          Muscle focus
        </Text>
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel="Week coverage"
          onPress={onOpenCoverage}
          hitSlop={8}
          style={styles.coverageLink}
        >
          <Text variant="label" color="primary">
            Week coverage
          </Text>
          <Glyph name="chevronRight" size={14} color={colors.primary} />
        </PressableScale>
      </View>

      <View style={styles.chips}>
        {primary.map((id) => (
          <Chip key={id} label={MUSCLES[id].label} tone="primary" />
        ))}
        {secondary.map((id) => (
          <Chip key={id} label={MUSCLES[id].label} />
        ))}
      </View>

      <View style={styles.diagram}>
        <AnatomyMap
          sex={sex}
          side={side}
          data={dayHighlights(day, side)}
          colors={[colors.musclePrimary, colors.muscleSecondary]}
          scale={width < 360 ? 0.68 : 0.8}
          accessibilityLabel={`${side} view. Highlighted for ${DAY_LABELS[dayKey].long}.`}
        />
      </View>
      <SegmentedControl label="Body side" options={SIDE_OPTIONS} value={side} onChange={setSide} />
    </Card>
  );
}

/** How often each muscle is planned across the whole week. */
function CoverageSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const sex = useAuthStore((s) => s.profile?.sex ?? 'male');
  const plan = usePlanStore((s) => s.plan);
  const [side, setSide] = useState<BodySide>('front');

  const counts = weeklyMuscleCounts(plan);
  const untrained = untrainedMuscles(counts);
  const trained = MUSCLE_IDS.filter((id) => counts[id] > 0);

  return (
    <ModalSheet visible={visible} title="Week coverage" onClose={onClose} tall>
      <View style={styles.sheetBody}>
        <Text color="textSecondary">Muscles in this week’s plan, shaded by training days.</Text>
        <View style={styles.diagram}>
          <AnatomyMap
            sex={sex}
            side={side}
            data={weekHighlights(counts, side)}
            colors={colors.muscleHeat}
            scale={width < 360 ? 0.6 : 0.72}
            accessibilityLabel={`${side} view. Muscles shaded by how often they are trained this week.`}
          />
        </View>
        <SegmentedControl
          label="Body side"
          options={SIDE_OPTIONS}
          value={side}
          onChange={setSide}
        />

        {trained.length === 0 ? (
          <Text color="textSecondary">
            Plan a few training days to see which muscles you hit this week.
          </Text>
        ) : (
          <>
            <Text variant="eyebrow" color="textSecondary">
              Trained
            </Text>
            <View style={styles.chips}>
              {MUSCLE_GROUPS.flatMap(({ id: group }) =>
                trained
                  .filter((id) => MUSCLES[id].group === group)
                  .map((id) => (
                    <Chip key={id} label={`${MUSCLES[id].label} ×${counts[id]}`} tone="primary" />
                  )),
              )}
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
          </>
        )}
      </View>
    </ModalSheet>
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
  restRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  restText: { flex: 1, gap: spacing.xs },
  dayTop: { gap: spacing.lg },
  dayHead: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  dayText: { flex: 1, gap: 4 },
  dayTitle: { fontSize: 30, lineHeight: 33, fontWeight: '800', letterSpacing: -0.9 },
  daySummary: { fontSize: 14, lineHeight: 20 },
  editLink: {
    marginTop: 6,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.sm,
  },
  /** The list card: 4 dp of padding above and below, 16 dp at the sides, rows divided inside. */
  flush: { paddingVertical: 0, paddingHorizontal: spacing.lg, gap: 0, overflow: 'hidden' },
  line: { height: EXERCISE_ROW_HEIGHT, flexDirection: 'row', alignItems: 'center', gap: 14 },
  lineIndex: { width: 28, letterSpacing: 0, fontSize: 12 },
  lineText: { flex: 1, gap: 2 },
  lineTitle: { fontSize: 16, lineHeight: 21, fontWeight: '700', letterSpacing: -0.2 },
  lineMuscles: { fontSize: 13, lineHeight: 18 },
  lineRx: { alignItems: 'flex-end' },
  lineSets: { fontSize: 17, lineHeight: 21, fontWeight: '800', letterSpacing: -0.3 },
  lineUnit: { fontSize: 11, lineHeight: 14, fontWeight: '600' },
  focusHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  coverageLink: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  diagram: { alignItems: 'center' },
  sheetBody: { gap: spacing.md, paddingBottom: spacing.xl },
});
