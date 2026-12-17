import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  Button,
  Card,
  Chip,
  ConfirmDialog,
  Input,
  LoadingCard,
  ModalSheet,
  Screen,
  Text,
} from '@/components/ui';
import { authErrorMessage } from '@/features/auth/errors';
import {
  applyWeekToPlan,
  castVote,
  deleteSplit,
  fetchSplit,
  fetchVotes,
  reportSplit,
} from '@/features/splits/api';
import { SplitDaysList } from '@/features/splits/components/SplitDaysList';
import { VoteButtons } from '@/features/splits/components/VoteButtons';
import {
  formatSummary,
  planMatchesSplit,
  planIsEmpty,
  summarizeSplit,
  voteOf,
  weekFromSplitDays,
  type Split,
} from '@/features/splits/logic';
import { findPreset, presetDays } from '@/features/splits/presets';
import { REPORT_REASONS, type ReportReason, type SplitDays } from '@/lib/schemas';
import { SPLIT_EDIT_HREF, SPLITS_HREF, WORKOUTS_HREF } from '@/lib/routes';
import { useGoBack } from '@/lib/useGoBack';
import { showError, showSuccess } from '@/lib/toast';
import { useAuthStore } from '@/store/auth';
import { usePlanStore } from '@/store/plan';
import { useSplitDraft } from '@/store/splitDraft';
import { useVotesStore } from '@/store/votes';
import { spacing } from '@/theme';

const REASON_LABELS: Record<ReportReason, string> = {
  spam: 'Spam',
  offensive: 'Offensive',
  unsafe: 'Unsafe advice',
  other: 'Other',
};

export default function SplitDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const preset = findPreset(id);

  if (preset) {
    return (
      <Detail
        name={preset.name}
        description={preset.description}
        days={presetDays(preset)}
        source={`${preset.name} (preset)`}
      />
    );
  }
  return <RemoteSplit id={id} />;
}

/** Loads a community or personal split, then shows it. */
function RemoteSplit({ id }: { id: string }) {
  const [state, setState] = useState<{
    id: string;
    split: Split | null;
    error: string | null;
  } | null>(null);

  useEffect(() => {
    let live = true;
    fetchSplit(id).then(
      (split) => {
        if (live) setState({ id, split, error: null });
      },
      (error: unknown) => {
        if (live) setState({ id, split: null, error: authErrorMessage(error) });
      },
    );
    return () => {
      live = false;
    };
  }, [id]);

  if (state?.id !== id) {
    return (
      <Screen>
        <LoadingCard label="Loading split" lines={4} />
      </Screen>
    );
  }
  if (!state.split) {
    return (
      <Screen>
        <Text variant="title">Split not found</Text>
        <Text color="textSecondary">
          {state.error ?? 'It may have been deleted, made private or hidden.'}
        </Text>
      </Screen>
    );
  }
  return (
    <Detail
      key={state.split.id}
      name={state.split.name}
      description={state.split.description}
      days={state.split.days}
      source={state.split.name}
      split={state.split}
    />
  );
}

interface DetailProps {
  name: string;
  description: string;
  days: SplitDays;
  /** Name stored on the plan backup when this split is applied. */
  source: string;
  /** Present for community/personal splits; presets have no votes, reports or author. */
  split?: Split;
}

function Detail({ name, description, days, source, split: initial }: DetailProps) {
  const router = useRouter();
  const goBack = useGoBack(SPLITS_HREF);
  const uid = useAuthStore((s) => s.user?.uid);
  const plan = usePlanStore((s) => s.plan);
  const votes = useVotesStore((s) => s.votes);
  const voteChecked = useVotesStore((s) => (initial ? s.checked[initial.id] : true));
  const loadDraft = useSplitDraft((s) => s.load);

  const [split, setSplit] = useState(initial);
  const [confirmApply, setConfirmApply] = useState(false);
  const [applying, setApplying] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [voting, setVoting] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [reason, setReason] = useState<ReportReason>('spam');
  const [details, setDetails] = useState('');
  const [sendingReport, setSendingReport] = useState(false);

  const own = !!split && split.authorUid === uid;
  const canSocial = !!split && !own && split.visibility === 'public';
  const summary = summarizeSplit(days);
  const inUse = planMatchesSplit(plan, days);

  // Look up this user's vote if the list did not already.
  useEffect(() => {
    if (!uid || !initial || voteChecked) return;
    fetchVotes(uid, [initial.id]).then(
      (found) => useVotesStore.getState().merge([initial.id], found),
      () => undefined,
    );
  }, [uid, initial, voteChecked]);

  const onApply = async () => {
    if (!uid) return;
    setApplying(true);
    try {
      await applyWeekToPlan(uid, weekFromSplitDays(days), plan, source);
      showSuccess('Split applied', `"${name}" is now your weekly plan.`);
      setConfirmApply(false);
      router.navigate(WORKOUTS_HREF);
    } catch (error) {
      showError('Could not apply split', authErrorMessage(error));
    } finally {
      setApplying(false);
      setConfirmApply(false);
    }
  };

  const onVote = async (next: -1 | 0 | 1) => {
    if (!uid || !split || voting) return;
    setVoting(true);
    try {
      const result = await castVote(split.id, uid, next);
      const { vote, ...counts } = result;
      useVotesStore.getState().setVote(split.id, vote);
      setSplit({ ...split, ...counts });
    } catch (error) {
      showError('Could not vote', authErrorMessage(error));
    } finally {
      setVoting(false);
    }
  };

  const onReport = async () => {
    if (!uid || !split) return;
    setSendingReport(true);
    try {
      await reportSplit(split.id, uid, { reason, details: details.trim() || undefined });
      showSuccess('Report sent', 'Thanks for helping keep splits friendly.');
      setReporting(false);
      setDetails('');
    } catch (error) {
      showError('Could not send report', authErrorMessage(error));
    } finally {
      setSendingReport(false);
    }
  };

  const onDelete = async () => {
    if (!split) return;
    setDeleting(true);
    try {
      await deleteSplit(split.id);
      showSuccess('Split deleted', `"${split.name}" was removed.`);
      goBack();
    } catch (error) {
      showError('Could not delete', authErrorMessage(error));
      setDeleting(false);
      setConfirmDelete(false);
    }
  };

  const onEdit = () => {
    if (!split) return;
    loadDraft(split);
    router.push(SPLIT_EDIT_HREF);
  };

  return (
    <Screen>
      <Stack.Screen options={{ title: name }} />

      <View style={styles.header}>
        <View style={styles.titleBlock}>
          <Text variant="title" accessibilityRole="header">
            {name}
          </Text>
          {split ? (
            <Text variant="caption" color="textSecondary">
              by {split.authorUsername}
            </Text>
          ) : null}
          <Text variant="label">{formatSummary(summary)}</Text>
        </View>
        {canSocial && split ? (
          <VoteButtons
            score={split.score}
            vote={voteOf(votes, split.id)}
            onVote={(next) => void onVote(next)}
            disabled={voting}
          />
        ) : null}
      </View>

      {inUse ? (
        <View style={styles.chips}>
          <Chip label="In use · this is your weekly plan" tone="accent" />
        </View>
      ) : null}

      {split && own ? (
        <View style={styles.chips}>
          <Chip label={split.visibility === 'private' ? 'Private' : 'Public'} tone="accent" />
          {split.hidden ? <Chip label="Hidden by reports" /> : null}
          {split.visibility === 'public' ? (
            <Chip label={`${split.upvotes} up · ${split.downvotes} down`} />
          ) : null}
        </View>
      ) : null}

      {description ? <Text color="textSecondary">{description}</Text> : null}

      <Button title="Apply to my plan" onPress={() => setConfirmApply(true)} />

      <SplitDaysList days={days} />

      {own ? (
        <Card>
          <Button title="Edit split" variant="secondary" onPress={onEdit} />
          <Button title="Delete split" variant="danger" onPress={() => setConfirmDelete(true)} />
        </Card>
      ) : null}

      {canSocial ? (
        <Button title="Report this split" variant="ghost" onPress={() => setReporting(true)} />
      ) : null}

      <ConfirmDialog
        visible={confirmApply}
        title={`Apply ${name}?`}
        message={
          planIsEmpty(plan)
            ? 'This sets your weekly plan to this split.'
            : 'This replaces your whole weekly plan. Your current plan is saved first, and you can restore it from the Splits tab.'
        }
        confirmLabel="Apply"
        loading={applying}
        onConfirm={() => void onApply()}
        onCancel={() => setConfirmApply(false)}
      />

      <ConfirmDialog
        visible={confirmDelete}
        title="Delete this split?"
        message="It will be removed for everyone, along with its votes. Plans that already used it are not affected."
        confirmLabel="Delete"
        destructive
        loading={deleting}
        onConfirm={() => void onDelete()}
        onCancel={() => setConfirmDelete(false)}
      />

      <ModalSheet visible={reporting} title="Report this split" onClose={() => setReporting(false)}>
        <View style={styles.reportBody}>
          <Text color="textSecondary">
            Splits reported by several people are hidden automatically.
          </Text>
          <View style={styles.chips}>
            {REPORT_REASONS.map((value) => (
              <Chip
                key={value}
                label={REASON_LABELS[value]}
                tone={reason === value ? 'accent' : 'neutral'}
                selected={reason === value}
                onPress={() => setReason(value)}
              />
            ))}
          </View>
          <Input
            label="Details (optional)"
            value={details}
            onChangeText={setDetails}
            maxLength={200}
            multiline
          />
          <Button title="Send report" loading={sendingReport} onPress={() => void onReport()} />
        </View>
      </ModalSheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  titleBlock: { flex: 1, minWidth: 0, gap: spacing.xs },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  reportBody: { gap: spacing.md, padding: spacing.lg },
});
