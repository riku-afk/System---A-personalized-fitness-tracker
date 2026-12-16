import { useState } from 'react';
import { View } from 'react-native';

import { Button, Card, ConfirmDialog, ModalSheet, Text } from '@/components/ui';
import type { CloudSummary } from '@/features/guest/api';
import type { ConflictChoice } from '@/features/guest/connect';
import { spacing } from '@/theme';

export interface ConflictSheetProps {
  visible: boolean;
  cloud: CloudSummary;
  phone: { level: number; workouts: number; planDays: number };
  busy: boolean;
  onChoose: (choice: ConflictChoice) => void;
  onCancel: () => void;
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** The account already has data: merge both, keep the account's, or keep the phone's. */
export function ConflictSheet({
  visible,
  cloud,
  phone,
  busy,
  onChoose,
  onCancel,
}: ConflictSheetProps) {
  const [confirm, setConfirm] = useState<'account' | 'phone' | null>(null);
  const account = cloud.profile;

  return (
    <>
      <ModalSheet
        visible={visible && confirm === null}
        title="This account already has data"
        onClose={busy ? () => undefined : onCancel}
      >
        <View style={{ gap: spacing.md }}>
          <Card>
            <Text variant="label">On the account</Text>
            <Text color="textSecondary">
              Level {account?.level ?? 1},{' '}
              {plural(account?.totals.workouts ?? 0, 'workout', 'workouts')},{' '}
              {plural(cloud.planDays, 'plan day', 'plan days')}
            </Text>
            <Text variant="label">On this phone</Text>
            <Text color="textSecondary">
              Level {phone.level}, {plural(phone.workouts, 'workout', 'workouts')},{' '}
              {plural(phone.planDays, 'plan day', 'plan days')}
            </Text>
          </Card>

          <Text color="textSecondary">
            Merging keeps the account&apos;s plan, fills its empty days from this phone and adds the
            workouts from this phone, with their XP.
          </Text>
          <Button
            title="Merge both (recommended)"
            loading={busy}
            onPress={() => onChoose('merge')}
          />
          <Button
            title="Keep the account's data"
            variant="secondary"
            disabled={busy}
            onPress={() => setConfirm('account')}
          />
          <Button
            title="Keep this phone's data"
            variant="secondary"
            disabled={busy}
            onPress={() => setConfirm('phone')}
          />
          <Button title="Cancel" variant="ghost" disabled={busy} onPress={onCancel} />
        </View>
      </ModalSheet>

      <ConfirmDialog
        visible={visible && confirm === 'account'}
        title="Discard this phone's data?"
        message="The guest data on this phone (level, workouts, plan) will be erased and the account's data used instead. This cannot be undone."
        confirmLabel="Discard phone data"
        destructive
        loading={busy}
        onConfirm={() => {
          setConfirm(null);
          onChoose('account');
        }}
        onCancel={() => setConfirm(null)}
      />
      <ConfirmDialog
        visible={visible && confirm === 'phone'}
        title="Replace the account's data?"
        message="The account's level, workouts and plan will be deleted and replaced with what is on this phone. This cannot be undone."
        confirmLabel="Replace account data"
        destructive
        loading={busy}
        onConfirm={() => {
          setConfirm(null);
          onChoose('phone');
        }}
        onCancel={() => setConfirm(null)}
      />
    </>
  );
}
