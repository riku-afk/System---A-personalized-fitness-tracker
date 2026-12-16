import { BundledImage } from '@/components/BundledImage';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, Text } from '@/components/ui';
import type { Quest } from '@/features/gamification/quests';
import { claimQuest } from '@/features/pet/api';
import type { ClaimKind } from '@/features/pet/coins';
import { questClaimState } from '@/features/pet/claimState';
import { petArt } from '../../../assets/system/pet';
import { showError, showSuccess } from '@/lib/toast';
import { useAuthStore } from '@/store/auth';
import { useClaimsStore } from '@/store/claims';
import { spacing } from '@/theme';

/** The coin reward under a quest: what it is worth, a Claim button once done, "Collected" after. */
export function QuestClaim({ quest, kind }: { quest: Quest; kind: ClaimKind }) {
  const uid = useAuthStore((s) => s.user?.uid);
  const profile = useAuthStore((s) => s.profile);
  const claimed = useClaimsStore((s) => s.claimed);
  const loaded = useClaimsStore((s) => s.loaded);
  const [busy, setBusy] = useState(false);

  const state = questClaimState(quest, kind, claimed, profile, new Date());
  if (state.status === 'none' || !uid) return null;

  const collect = async () => {
    if (state.status !== 'claimable') return;
    setBusy(true);
    try {
      await claimQuest(uid, state.claim, state.amount);
      showSuccess(`+${state.amount} coins`, 'Collected for Pip');
    } catch {
      showError('Could not collect the reward', 'Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  };

  const text =
    state.status === 'claimed'
      ? `Collected ${state.amount} coins`
      : state.status === 'blocked'
        ? state.reason
        : `Reward: ${state.amount} coins`;

  return (
    <View style={styles.row}>
      <BundledImage
        source={petArt.currency.coin}
        style={styles.coin}
        accessibilityIgnoresInvertColors
      />
      <Text
        variant="caption"
        color={state.status === 'claimed' ? 'success' : 'textSecondary'}
        style={styles.text}
      >
        {text}
      </Text>
      {state.status === 'claimable' ? (
        <Button
          title="Claim"
          accessibilityLabel={`Claim ${state.amount} coins for ${quest.title}`}
          loading={busy}
          disabled={!loaded}
          onPress={collect}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  coin: { width: 20, height: 20 },
  text: { flex: 1 },
});
