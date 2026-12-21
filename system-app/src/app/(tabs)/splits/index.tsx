import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  Button,
  Card,
  Chip,
  ConfirmDialog,
  Glyph,
  LoadingList,
  Pagination,
  Screen,
  ScreenHeader,
  SegmentedControl,
  Text,
} from '@/components/ui';
import { authErrorMessage } from '@/features/auth/errors';
import {
  castVote,
  fetchCommunitySplits,
  fetchLatestBackup,
  fetchMySplits,
  restoreLatestBackup,
  type PlanBackup,
} from '@/features/splits/api';
import { isGuestUid } from '@/features/guest/guestUser';
import { isRecommended, sortForLevel } from '@/features/onboarding/experience';
import { SplitCard } from '@/features/splits/components/SplitCard';
import {
  planMatchesSplit,
  sortSplits,
  voteOf,
  type Split,
  type SplitSort,
} from '@/features/splits/logic';
import { PRESETS, presetDays } from '@/features/splits/presets';
import { useSplitList } from '@/features/splits/useSplitList';
import { SPLIT_EDIT_HREF, splitHref } from '@/lib/routes';
import { showError, showSuccess } from '@/lib/toast';
import { usePagination } from '@/lib/usePagination';
import { useAuthStore } from '@/store/auth';
import { useExperienceLevel } from '@/store/onboarding';
import { usePlanStore } from '@/store/plan';
import { useSplitDraft } from '@/store/splitDraft';
import { useVotesStore } from '@/store/votes';
import { radius, spacing, useTheme } from '@/theme';
import { PressableScale } from '@/components/ui/PressableScale';

type Tab = 'presets' | 'community' | 'mine';

const TABS = [
  { value: 'presets', label: 'Presets' },
  { value: 'community', label: 'Community' },
  { value: 'mine', label: 'Mine' },
] as const;

const SORTS: readonly { value: SplitSort; label: string }[] = [
  { value: 'top', label: 'Top' },
  { value: 'new', label: 'New' },
];

const PAGE_SIZE = 5;

export default function SplitsScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const uid = useAuthStore((s) => s.user?.uid);
  const votes = useVotesStore((s) => s.votes);
  const level = useExperienceLevel(uid);
  const plan = usePlanStore((s) => s.plan);
  const startDraft = useSplitDraft((s) => s.load);

  const [tab, setTab] = useState<Tab>('presets');
  const [sort, setSort] = useState<SplitSort>('top');
  const [reload, setReload] = useState(0);
  const [votingId, setVotingId] = useState<string | null>(null);

  const [backup, setBackup] = useState<PlanBackup | null>(null);
  const [confirmRestore, setConfirmRestore] = useState(false);
  const [restoring, setRestoring] = useState(false);

  // Offer "Restore previous plan" whenever a backup exists.
  useFocusEffect(
    useCallback(() => {
      if (!uid) return;
      let live = true;
      fetchLatestBackup(uid).then(
        (latest) => {
          if (live) setBackup(latest);
        },
        () => undefined,
      );
      return () => {
        live = false;
      };
    }, [uid]),
  );

  // Guests have no account: the shared library needs one, so nothing is fetched for them.
  const guest = isGuestUid(uid);
  const loadCommunity = useCallback(
    () => (guest ? Promise.resolve([]) : fetchCommunitySplits(sort)),
    [guest, sort],
  );
  const loadMine = useCallback(
    async () => sortSplits(uid && !guest ? await fetchMySplits(uid) : [], 'new'),
    [uid, guest],
  );
  const community = useSplitList(`community:${sort}:${reload}`, loadCommunity, uid, true);
  const mine = useSplitList(`mine:${reload}`, loadMine, uid, false);

  const list = tab === 'community' ? community : mine;

  // Each tab and sort starts on its own first page.
  // The splits that fit the user's level come first.
  const presets = useMemo(() => (level ? sortForLevel(PRESETS, level) : PRESETS), [level]);
  const presetPaging = usePagination(presets, PAGE_SIZE);
  const listPaging = usePagination(list.splits, PAGE_SIZE, `${tab}:${sort}:${reload}`);

  const onVote = async (split: Split, next: -1 | 0 | 1) => {
    if (!uid || votingId) return;
    setVotingId(split.id);
    try {
      const result = await castVote(split.id, uid, next);
      useVotesStore.getState().setVote(split.id, result.vote);
      community.applyVote(split.id, result);
    } catch (error) {
      showError('Could not vote', authErrorMessage(error));
    } finally {
      setVotingId(null);
    }
  };

  const onRestore = async () => {
    if (!uid) return;
    setRestoring(true);
    try {
      const restored = await restoreLatestBackup(uid);
      showSuccess('Plan restored', `Your plan from before "${restored.source}" is back.`);
      setBackup(null);
    } catch (error) {
      showError('Could not restore', authErrorMessage(error));
    } finally {
      setRestoring(false);
      setConfirmRestore(false);
    }
  };

  const createSplit = () => {
    startDraft(null);
    router.push(SPLIT_EDIT_HREF);
  };

  return (
    <Screen>
      <View style={styles.header}>
        <ScreenHeader eyebrow="Training library" title="Splits" />
        <Text color="textSecondary">
          Ready-made weekly plans. Apply one to replace your plan, or build and share your own.
        </Text>
      </View>

      {backup ? (
        <Card>
          <Text variant="label">Previous plan saved</Text>
          <Text color="textSecondary">
            Your plan from before &quot;{backup.source}&quot; was applied can be put back.
          </Text>
          <Button
            title="Restore previous plan"
            variant="secondary"
            onPress={() => setConfirmRestore(true)}
          />
        </Card>
      ) : null}

      <SegmentedControl label="Browse" options={TABS} value={tab} onChange={setTab} />

      {tab === 'presets' ? (
        <>
          <View style={styles.list}>
            {presetPaging.pageItems.map((preset) => (
              <SplitCard
                key={preset.id}
                name={preset.name}
                description={preset.description}
                days={presetDays(preset)}
                inUse={planMatchesSplit(plan, presetDays(preset))}
                tags={
                  isRecommended(level, preset.id) ? ['Preset', 'Recommended for you'] : ['Preset']
                }
                onPress={() => router.push(splitHref(preset.id))}
              />
            ))}
          </View>
          <Pagination
            page={presetPaging.page}
            pageCount={presetPaging.pageCount}
            onChange={presetPaging.setPage}
            noun="presets"
          />
        </>
      ) : null}

      {guest && tab !== 'presets' ? (
        <Card>
          <Text variant="label">Connect an account to use this</Text>
          <Text color="textSecondary">
            {tab === 'community'
              ? 'Browsing and voting on community splits needs an account, because they are shared online.'
              : 'Creating and sharing your own splits needs an account, because they are stored online.'}{' '}
            Presets and your plan keep working on this phone.
          </Text>
        </Card>
      ) : null}

      {tab === 'community' && !guest ? (
        <View style={styles.sortRow}>
          {SORTS.map((option) => (
            <Chip
              key={option.value}
              label={option.label}
              tone={sort === option.value ? 'accent' : 'neutral'}
              selected={sort === option.value}
              onPress={() => setSort(option.value)}
            />
          ))}
        </View>
      ) : null}

      {tab === 'mine' && !guest ? (
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel="Create a split"
          onPress={createSplit}
          style={[styles.make, { borderColor: colors.borderStrong }]}
        >
          <Glyph name="plus" size={16} color={colors.textSecondary} />
          <Text variant="label" color="textSecondary">
            Build your own split
          </Text>
        </PressableScale>
      ) : null}

      {tab !== 'presets' && !guest ? (
        <>
          {list.loading ? <LoadingList label="Loading splits" /> : null}

          {list.error ? (
            <Card>
              <Text color="danger" accessibilityLiveRegion="polite">
                {list.error}
              </Text>
              <Button
                title="Try again"
                variant="secondary"
                onPress={() => setReload((n) => n + 1)}
              />
            </Card>
          ) : null}

          {!list.loading && !list.error && list.splits.length === 0 ? (
            <Text color="textSecondary">
              {tab === 'community'
                ? 'No community splits yet. Be the first to share one from the Mine tab.'
                : 'You have not created a split yet.'}
            </Text>
          ) : null}

          <View style={styles.list}>
            {listPaging.pageItems.map((split) => {
              const own = split.authorUid === uid;
              return (
                <SplitCard
                  key={split.id}
                  name={split.name}
                  description={split.description}
                  days={split.days}
                  inUse={planMatchesSplit(plan, split.days)}
                  author={tab === 'community' ? split.authorUsername : undefined}
                  tags={
                    tab === 'mine'
                      ? [
                          split.visibility === 'private' ? 'Private' : 'Public',
                          ...(split.hidden ? ['Hidden'] : []),
                        ]
                      : undefined
                  }
                  voting={
                    tab === 'community'
                      ? {
                          score: split.score,
                          vote: voteOf(votes, split.id),
                          onVote: (next) => void onVote(split, next),
                          disabled: own || votingId !== null,
                          disabledHint: own ? 'You cannot vote on your own split' : undefined,
                        }
                      : undefined
                  }
                  onPress={() => router.push(splitHref(split.id))}
                />
              );
            })}
          </View>
          <Pagination
            page={listPaging.page}
            pageCount={listPaging.pageCount}
            onChange={listPaging.setPage}
            noun="splits"
          />
        </>
      ) : null}

      <ConfirmDialog
        visible={confirmRestore}
        title="Restore previous plan?"
        message="This replaces your current weekly plan with the one that was saved before the last split was applied."
        confirmLabel="Restore"
        loading={restoring}
        onConfirm={() => void onRestore()}
        onCancel={() => setConfirmRestore(false)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { gap: spacing.xs },
  list: { gap: spacing.lg },
  make: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    borderRadius: radius.card,
    borderWidth: 1.5,
    borderStyle: 'dashed',
  },
  sortRow: { flexDirection: 'row', gap: spacing.sm },
});
