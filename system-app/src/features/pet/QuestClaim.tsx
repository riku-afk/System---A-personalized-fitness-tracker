import { useState } from 'react';

import { playSfx } from '@/features/sound/sfx';
import type { Quest } from '@/features/gamification/quests';
import { claimQuest } from '@/features/pet/api';
import type { ClaimKind } from '@/features/pet/coins';
import { questClaimState, type QuestClaimState } from '@/features/pet/claimState';
import { showError, showSuccess } from '@/lib/toast';
import { useAuthStore } from '@/store/auth';
import { useClaimsStore } from '@/store/claims';

export interface QuestClaim {
  state: QuestClaimState;
  /** True while the coins are being saved. */
  busy: boolean;
  /** False until the claims have loaded, so a quest is not offered twice. */
  ready: boolean;
  collect: () => Promise<void>;
}

/**
 * The coin reward of a quest: what it is worth, whether it can be collected yet, and the action
 * that collects it. Pass no `kind` for a quest that carries no reward.
 */
export function useQuestClaim(quest: Quest, kind: ClaimKind | undefined): QuestClaim {
  const uid = useAuthStore((s) => s.user?.uid);
  const profile = useAuthStore((s) => s.profile);
  const claimed = useClaimsStore((s) => s.claimed);
  const ready = useClaimsStore((s) => s.loaded);
  const [busy, setBusy] = useState(false);

  const state: QuestClaimState =
    kind && uid ? questClaimState(quest, kind, claimed, profile, new Date()) : { status: 'none' };

  const collect = async () => {
    if (state.status !== 'claimable' || !uid) return;
    setBusy(true);
    try {
      await claimQuest(uid, state.claim, state.amount);
      playSfx('coin');
      showSuccess(`+${state.amount} coins`, 'Collected for Pip');
    } catch {
      showError('Could not collect the reward', 'Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  };

  return { state, busy, ready, collect };
}
