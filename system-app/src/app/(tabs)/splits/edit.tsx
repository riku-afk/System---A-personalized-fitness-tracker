import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  Button,
  Card,
  ConfirmDialog,
  Input,
  Screen,
  SegmentedControl,
  Text,
} from '@/components/ui';
import { authErrorMessage } from '@/features/auth/errors';
import { createSplit, updateSplit } from '@/features/splits/api';
import { daysFromPlan, formatSummary, planIsEmpty, summarizeSplit } from '@/features/splits/logic';
import { DAY_KEYS, DAY_LABELS } from '@/lib/dates';
import { SPLITS_HREF, splitEditDayHref } from '@/lib/routes';
import {
  SPLIT_DESCRIPTION_MAX,
  SPLIT_NAME_MAX,
  splitContentSchema,
  type SplitVisibility,
} from '@/lib/schemas';
import { showError, showSuccess } from '@/lib/toast';
import { useAuthStore } from '@/store/auth';
import { usePlanStore } from '@/store/plan';
import { useSplitDraft } from '@/store/splitDraft';
import { minTouchTarget, radius, spacing, useTheme } from '@/theme';
import { PressableScale } from '@/components/ui/PressableScale';

const VISIBILITY_OPTIONS = [
  { value: 'public', label: 'Public' },
  { value: 'private', label: 'Private' },
] as const;

interface FieldErrors {
  name?: string;
  description?: string;
  days?: string;
}

/** Create or edit a split. The draft lives in a store so the day editor can change it. */
export default function EditSplitScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const uid = useAuthStore((s) => s.user?.uid);
  const username = useAuthStore((s) => s.profile?.username);
  const plan = usePlanStore((s) => s.plan);
  const draft = useSplitDraft();

  const [errors, setErrors] = useState<FieldErrors>({});
  const [saving, setSaving] = useState(false);
  const [confirmCopy, setConfirmCopy] = useState(false);

  const editing = draft.editingId !== null;
  const summary = summarizeSplit(draft.days);
  const hasDays = Object.keys(draft.days).length > 0;

  const copyPlan = () => {
    draft.setDays(daysFromPlan(plan));
    setErrors((e) => ({ ...e, days: undefined }));
    setConfirmCopy(false);
  };

  const onSave = async () => {
    if (!uid || !username) return;
    const result = splitContentSchema.safeParse({
      name: draft.name,
      description: draft.description,
      visibility: draft.visibility,
      days: draft.days,
    });
    if (!result.success) {
      const next: FieldErrors = {};
      for (const issue of result.error.issues) {
        const field = issue.path[0];
        if (field === 'name') next.name ??= issue.message;
        else if (field === 'description') next.description ??= issue.message;
        else if (field === 'days') next.days ??= issue.message;
      }
      setErrors(next);
      return;
    }
    setErrors({});
    setSaving(true);
    try {
      if (draft.editingId) await updateSplit(draft.editingId, result.data);
      else await createSplit({ uid, username }, result.data);
      showSuccess(
        editing ? 'Split updated' : 'Split created',
        result.data.visibility === 'public'
          ? 'It is now in the Community list.'
          : 'It is saved privately.',
      );
      draft.reset();
      router.navigate(SPLITS_HREF);
    } catch (error) {
      showError('Could not save split', authErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen>
      <Stack.Screen options={{ title: editing ? 'Edit split' : 'New split' }} />

      <Input
        label="Name"
        value={draft.name}
        onChangeText={(name) => draft.patch({ name })}
        error={errors.name}
        maxLength={SPLIT_NAME_MAX}
        placeholder="e.g. 4-day Upper/Lower"
      />
      <Input
        label="Description (optional)"
        value={draft.description}
        onChangeText={(description) => draft.patch({ description })}
        error={errors.description}
        maxLength={SPLIT_DESCRIPTION_MAX}
        multiline
        placeholder="Who is it for? How should it be run?"
      />
      <SegmentedControl
        label="Who can see it"
        options={VISIBILITY_OPTIONS}
        value={draft.visibility}
        onChange={(visibility: SplitVisibility) => draft.patch({ visibility })}
      />
      <Text variant="caption" color="textSecondary">
        {draft.visibility === 'public'
          ? 'Public splits appear in Community, where others can apply, vote on and report them.'
          : 'Private splits are only visible to you.'}
      </Text>

      <View style={styles.daysHeader}>
        <Text variant="heading" accessibilityRole="header">
          Days
        </Text>
        <Text color="textSecondary">{hasDays ? formatSummary(summary) : 'No days yet'}</Text>
      </View>

      <Button
        title="Start from my current plan"
        variant="secondary"
        disabled={planIsEmpty(plan)}
        onPress={() => (hasDays ? setConfirmCopy(true) : copyPlan())}
      />

      <Card style={styles.dayCard}>
        {DAY_KEYS.map((key) => {
          const day = draft.days[key];
          return (
            <PressableScale
              key={key}
              accessibilityRole="button"
              accessibilityLabel={`${DAY_LABELS[key].long}: ${day ? day.title : 'not planned'}`}
              onPress={() => router.push(splitEditDayHref(key))}
              style={[styles.dayRow, { borderColor: colors.border }]}
            >
              <Text variant="label" style={styles.dayName}>
                {DAY_LABELS[key].short}
              </Text>
              <Text style={styles.dayTitle} color={day ? 'text' : 'textSecondary'}>
                {day ? day.title : 'Not planned'}
              </Text>
              <Text color="textSecondary">
                {day ? (day.restDay ? 'Rest' : `${day.exercises.length} ex.`) : '+'}
              </Text>
            </PressableScale>
          );
        })}
      </Card>
      {errors.days ? (
        <Text color="danger" accessibilityLiveRegion="polite">
          {errors.days}
        </Text>
      ) : null}

      <Button
        title={editing ? 'Save changes' : 'Create split'}
        loading={saving}
        onPress={() => void onSave()}
      />

      <ConfirmDialog
        visible={confirmCopy}
        title="Replace the days?"
        message="This replaces the days in this split with your current weekly plan."
        confirmLabel="Replace"
        onConfirm={copyPlan}
        onCancel={() => setConfirmCopy(false)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  daysHeader: { gap: spacing.xs },
  dayCard: { padding: 0, gap: 0, overflow: 'hidden', borderRadius: radius.lg },
  dayRow: {
    minHeight: minTouchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  dayName: { width: 40 },
  dayTitle: { flex: 1 },
});
