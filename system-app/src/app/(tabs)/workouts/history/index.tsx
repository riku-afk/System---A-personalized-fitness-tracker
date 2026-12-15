import { useRouter } from 'expo-router';
import { useRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import {
  Button,
  Card,
  Chip,
  LoadingList,
  Pagination,
  Screen,
  Text,
  type ViewHandle,
} from '@/components/ui';
import {
  formatDuration,
  formatSessionDate,
  formatVolume,
  type Session,
} from '@/features/sessions/logic';
import { HISTORY_LIMIT } from '@/features/sessions/api';
import { WORKOUTS_HREF } from '@/lib/routes';
import { usePagination } from '@/lib/usePagination';
import { useSessionsStore } from '@/store/sessions';
import { radius, spacing, useTheme } from '@/theme';

const PAGE_SIZE = 10;

export default function HistoryScreen() {
  const router = useRouter();
  const sessions = useSessionsStore((s) => s.sessions);
  const loaded = useSessionsStore((s) => s.loaded);
  const error = useSessionsStore((s) => s.error);
  const paging = usePagination(sessions, PAGE_SIZE);
  const listRef = useRef<ViewHandle>(null);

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

      <View ref={listRef} style={styles.list}>
        {paging.pageItems.map((session) => (
          <SessionRow
            key={session.id}
            session={session}
            onPress={() =>
              router.push({ pathname: '/workouts/history/[id]', params: { id: session.id } })
            }
          />
        ))}
      </View>
      <Pagination
        page={paging.page}
        pageCount={paging.pageCount}
        onChange={paging.setPage}
        noun="workouts"
        scrollTo={listRef}
      />

      {sessions.length >= HISTORY_LIMIT ? (
        <Text variant="caption" color="textSecondary">
          Showing your latest {HISTORY_LIMIT} workouts.
        </Text>
      ) : null}
    </Screen>
  );
}

function SessionRow({ session, onPress }: { session: Session; onPress: () => void }) {
  const { colors } = useTheme();
  const duration = formatDuration((session.endedAt - session.startedAt) / 1000);
  const waiting = useSessionsStore((s) => session.id in s.pending);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${session.title}, ${formatSessionDate(session.startedAt)}, ${duration}, ${session.totalSets} sets${waiting ? ', waiting to sync' : ''}`}
      onPress={onPress}
      style={[styles.row, { backgroundColor: colors.surface, borderColor: colors.border }]}
    >
      <Text variant="heading">{session.title}</Text>
      <Text variant="caption" color="textSecondary">
        {formatSessionDate(session.startedAt)}
      </Text>
      {waiting ? (
        <Text variant="caption" color="warning">
          Saved on this device · waiting to sync
        </Text>
      ) : null}
      <View style={styles.chips}>
        <Chip label={duration} />
        <Chip label={`${session.totalSets} ${session.totalSets === 1 ? 'set' : 'sets'}`} />
        <Chip label={formatVolume(session.totalVolume)} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.lg },
  row: { padding: spacing.lg, gap: spacing.sm, borderRadius: radius.lg, borderWidth: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
