import { BundledImage } from '@/components/BundledImage';
import { StyleSheet, View } from 'react-native';

import { Glyph, Ring, Text } from '@/components/ui';
import type { Quest } from '@/features/gamification/quests';
import type { ClaimKind } from '@/features/pet/coins';
import { useQuestClaim } from '@/features/pet/QuestClaim';
import { radius, spacing, useTheme } from '@/theme';
import { petArt } from '../../../../assets/system/pet';
import { PressableScale } from '@/components/ui/PressableScale';

const ICON = 40;

/**
 * One quest: a ring (or a tick once done), the title and what is left, and on the right either the
 * count or, with `claim`, a button that turns the finished quest into coins for Pip.
 */
export function QuestRow({ quest, claim }: { quest: Quest; claim?: ClaimKind }) {
  const { colors } = useTheme();
  const reward = useQuestClaim(quest, claim);
  const { state } = reward;
  const fraction = quest.goal > 0 ? quest.progress / quest.goal : 0;

  const note =
    state.status === 'claimed'
      ? { text: `Collected ${state.amount} coins`, color: 'success' as const }
      : state.status === 'blocked'
        ? { text: state.reason, color: 'textSecondary' as const }
        : state.status === 'locked'
          ? { text: `Reward: ${state.amount} coins`, color: 'textSecondary' as const }
          : null;

  return (
    <View
      accessible={state.status !== 'claimable'}
      accessibilityLabel={`${quest.title}. ${quest.done ? 'Done' : `${quest.progress} of ${quest.goal}`}. ${quest.detail}`}
      style={styles.row}
    >
      {quest.done ? (
        <View style={[styles.icon, { backgroundColor: colors.primarySoft }]}>
          <Glyph name="check" size={19} color={colors.primary} strokeWidth={2.6} />
        </View>
      ) : (
        <Ring size={ICON} stroke={3.5} fraction={fraction}>
          <Text variant="label" style={styles.count}>
            {quest.progress}
          </Text>
        </Ring>
      )}

      <View style={styles.body}>
        <Text variant="label" style={styles.title}>
          {quest.title}
        </Text>
        <Text variant="caption" color="textSecondary">
          {quest.detail}
        </Text>
        {note ? (
          <View style={styles.note}>
            {state.status === 'locked' || state.status === 'claimed' ? (
              <BundledImage
                source={petArt.currency.coin}
                style={styles.coin}
                accessibilityIgnoresInvertColors
              />
            ) : null}
            <Text variant="caption" color={note.color}>
              {note.text}
            </Text>
          </View>
        ) : null}
      </View>

      {state.status === 'claimable' ? (
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel={`Claim ${state.amount} coins for ${quest.title}`}
          accessibilityState={{ disabled: !reward.ready || reward.busy, busy: reward.busy }}
          disabled={!reward.ready || reward.busy}
          onPress={() => void reward.collect()}
          hitSlop={6}
          style={({ pressed }) => [
            styles.claim,
            { backgroundColor: colors.primary },
            (pressed || reward.busy || !reward.ready) && styles.dim,
          ]}
        >
          <BundledImage
            source={petArt.currency.coin}
            style={styles.coin}
            accessibilityIgnoresInvertColors
          />
          <Text variant="label" style={{ color: colors.onPrimary, fontWeight: '800' }}>
            Claim +{state.amount}
          </Text>
        </PressableScale>
      ) : quest.done ? null : (
        <Text variant="label" color="textSecondary">
          {quest.progress}/{quest.goal}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md },
  icon: {
    width: ICON,
    height: ICON,
    borderRadius: ICON / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  count: { fontWeight: '800', fontSize: 12 },
  body: { flex: 1, minWidth: 0, gap: 2 },
  title: { lineHeight: 19 },
  note: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginTop: 2 },
  coin: { width: 14, height: 14 },
  claim: {
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
  },
  dim: { opacity: 0.6 },
});
