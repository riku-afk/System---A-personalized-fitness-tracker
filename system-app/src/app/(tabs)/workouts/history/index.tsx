import { format } from 'date-fns';
import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Button, Card, Glyph, LoadingList, Screen, Text } from '@/components/ui';
import { InfiniteBox } from '@/components/ui/InfiniteBox';
import {
  formatDuration,
  formatSessionDate,
  formatVolume,
  type Session,
} from '@/features/sessions/logic';
import { HISTORY_LIMIT } from '@/features/sessions/api';
import { useAllTimeTotals, type SessionTotals } from '@/features/sessions/allTime';
import { WORKOUTS_HREF } from '@/lib/routes';
import { useAuthStore } from '@/store/auth';
import { useSessionsStore } from '@/store/sessions';
import { radius, spacing, useTheme } from '@/theme';
import { PressableScale } from '@/components/ui/PressableScale';

/** Workouts shown at first, and added each time the list is scrolled to its end. */
const WORKOUTS_PER_BATCH = 5;
/** Height of one row, so the list box is exactly five rows tall. */
const ROW_HEIGHT = 76;

export default function HistoryScreen() {
  const router = useRouter();
  const sessions = useSessionsStore((s) => s.sessions);
  const loaded = useSessionsStore((s) => s.loaded);
  const error = useSessionsStore((s) => s.error);
  const uid = useAuthStore((s) => s.user?.uid);
  const { totals } = useAllTimeTotals(uid, sessions);
  const count =
    totals.workouts > sessions.length
      ? `latest ${sessions.length} of ${totals.workouts}`
      : `${sessions.length} in total`;

  return (
    <Screen>
      {error ? (
        <Text color="danger" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}

      {!loaded && !error ? <LoadingList label="Loading your history" /> : null}

      {loaded && sessions.length === 0 ? (
        <Card>
          <Text variant="heading">No workouts yet</Text>
          <Text color="textSecondary">Finish a workout and it will show up here.</Text>
          <Button title="Back to workouts" onPress={() => router.replace(WORKOUTS_HREF)} />
        </Card>
      ) : null}

      {sessions.length > 0 ? (
        <>
          <SummaryCard totals={totals} />

          <View style={styles.section}>
            <View style={styles.sectionHead}>
              <Text variant="heading" accessibilityRole="header">
                Workouts
              </Text>
              <Text variant="caption" color="textSecondary">
                {count}
              </Text>
            </View>
            <Card style={styles.listCard}>
              <InfiniteBox
                variant="plain"
                items={sessions}
                keyExtractor={(session) => session.id}
                batchSize={WORKOUTS_PER_BATCH}
                maxHeight={WORKOUTS_PER_BATCH * ROW_HEIGHT}
                loadDistance={ROW_HEIGHT}
                accessibilityLabel={`Workouts, ${count}`}
                renderItem={(session, { last }) => (
                  <SessionRow
                    session={session}
                    last={last}
                    onPress={() =>
                      router.push({
                        pathname: '/workouts/history/[id]',
                        params: { id: session.id },
                      })
                    }
                  />
                )}
              />
            </Card>
          </View>
        </>
      ) : null}

      {totals.workouts > sessions.length ? (
        <Text variant="caption" color="textSecondary">
          Listing your latest {HISTORY_LIMIT} workouts. The totals above count all {totals.workouts}
          .
        </Text>
      ) : null}
    </Screen>
  );
}

/** Everything in the history added up: how many workouts, sets, kilograms and hours. */
function SummaryCard({ totals }: { totals: SessionTotals }) {
  const cells: [string, string][] = [
    ['Workouts', String(totals.workouts)],
    ['Sets', totals.sets.toLocaleString('en-US')],
    ['Volume', formatVolume(totals.volume)],
    ['Time', formatDuration(totals.seconds)],
  ];

  return (
    <Card accessibilityLabel="History summary" style={styles.summary}>
      <Text variant="eyebrow" color="textSecondary">
        All time
      </Text>
      <View style={styles.cells}>
        {cells.map(([label, value]) => (
          <View
            key={label}
            accessible
            accessibilityLabel={`${label}: ${value}`}
            style={styles.cell}
          >
            <Text variant="heading" style={styles.cellValue} numberOfLines={1} adjustsFontSizeToFit>
              {value}
            </Text>
            <Text variant="caption" color="textSecondary">
              {label}
            </Text>
          </View>
        ))}
      </View>
    </Card>
  );
}

function SessionRow({
  session,
  last,
  onPress,
}: {
  session: Session;
  last: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  const duration = formatDuration((session.endedAt - session.startedAt) / 1000);
  const waiting = useSessionsStore((s) => session.id in s.pending);
  const sets = `${session.totalSets} ${session.totalSets === 1 ? 'set' : 'sets'}`;

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={`${session.title}, ${formatSessionDate(session.startedAt)}, ${duration}, ${session.totalSets} sets${waiting ? ', waiting to sync' : ''}`}
      onPress={onPress}
      style={[styles.row, !last && { borderBottomColor: colors.border, borderBottomWidth: 1 }]}
    >
      <View style={[styles.date, { backgroundColor: colors.surfaceAlt }]}>
        <Text style={styles.day}>{format(session.startedAt, 'd')}</Text>
        <Text variant="eyebrow" color="textSecondary" style={styles.month}>
          {format(session.startedAt, 'MMM')}
        </Text>
      </View>
      <View style={styles.text}>
        <Text style={styles.title} numberOfLines={1}>
          {session.title}
        </Text>
        <Text variant="caption" color="textSecondary" numberOfLines={1}>
          {`${duration} · ${sets} · ${formatVolume(session.totalVolume)}`}
        </Text>
        {waiting ? (
          <Text variant="caption" color="warning" numberOfLines={1}>
            Saved on this device · waiting to sync
          </Text>
        ) : null}
      </View>
      <Glyph name="chevronRight" size={18} color={colors.textSecondary} />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  summary: { gap: spacing.md },
  cells: { flexDirection: 'row', gap: spacing.md },
  cell: { flex: 1, gap: 2 },
  cellValue: { fontWeight: '800' },
  section: { gap: spacing.md },
  sectionHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  listCard: { paddingVertical: 0, paddingHorizontal: spacing.lg, gap: 0, overflow: 'hidden' },
  row: { height: ROW_HEIGHT, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  date: {
    width: 46,
    height: 50,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  day: { fontSize: 18, lineHeight: 20, fontWeight: '800' },
  month: { fontSize: 10, lineHeight: 12, letterSpacing: 0.5 },
  text: { flex: 1, gap: 2 },
  title: { fontSize: 16, lineHeight: 21, fontWeight: '700', letterSpacing: -0.2 },
});
