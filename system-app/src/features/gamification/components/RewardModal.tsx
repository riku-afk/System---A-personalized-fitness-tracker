import { BundledImage } from '@/components/BundledImage';
import { useState } from 'react';
import { Modal, ScrollView, StyleSheet, View } from 'react-native';

import { Pip } from '@/components/Pip';
import { Button, Text } from '@/components/ui';
import type { Reward } from '@/features/gamification/award';
import { AchievementGlyph } from '@/features/gamification/components/AchievementGlyph';
import { XpBar } from '@/features/gamification/components/XpBar';
import { levelProgress } from '@/features/gamification/levels';
import { petArt } from '../../../../assets/system/pet';
import { XP_PER_SET, XP_PLAN_BONUS, XP_SESSION_BONUS } from '@/features/gamification/xp';
import { useRewardStore } from '@/store/reward';
import { radius, spacing, useTheme } from '@/theme';

/** Shows what the workout just finished earned. Mount once, inside the tabs layout. */
export function RewardModal() {
  const reward = useRewardStore((s) => s.reward);
  const dismiss = useRewardStore((s) => s.dismiss);
  if (!reward) return null;
  // Keyed so a new reward always starts at the summary step.
  return (
    <RewardDialog key={`${reward.xpBefore}-${reward.xpAfter}`} reward={reward} onDone={dismiss} />
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.line}>
      <Text color="textSecondary" style={styles.lineLabel}>
        {label}
      </Text>
      <Text variant="label">{value}</Text>
    </View>
  );
}

function CoinsEarned({ coins }: { coins: number }) {
  return (
    <View accessible accessibilityLabel={`${coins} coins earned for Pip`} style={styles.coins}>
      <BundledImage
        source={petArt.currency.coin}
        style={styles.coinIcon}
        accessibilityIgnoresInvertColors
      />
      <Text variant="label">+{coins} coins for Pip</Text>
    </View>
  );
}

function RewardDialog({ reward, onDone }: { reward: Reward; onDone: () => void }) {
  const { colors } = useTheme();
  const [step, setStep] = useState<'summary' | 'levelup'>('summary');
  const { breakdown } = reward;

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onDone}>
      <View style={[styles.center, { backgroundColor: colors.overlay }]}>
        <View
          accessibilityViewIsModal
          style={[styles.dialog, { backgroundColor: colors.surface, borderColor: colors.border }]}
        >
          {step === 'summary' ? (
            <ScrollView contentContainerStyle={styles.body}>
              <View style={styles.top}>
                <View style={styles.topText}>
                  <Text variant="eyebrow" color="textSecondary" accessibilityRole="header">
                    Workout saved
                  </Text>
                  <Text
                    variant="display"
                    color="primary"
                    accessibilityLabel={`${breakdown.total} experience points earned`}
                  >
                    +{breakdown.total} XP
                  </Text>
                </View>
                <Pip pose="celebrate" height={96} />
              </View>

              <View style={styles.lines}>
                <Line
                  label={`${breakdown.sets} ${breakdown.sets === 1 ? 'set' : 'sets'} × ${XP_PER_SET}`}
                  value={`+${breakdown.setsXp}`}
                />
                <Line label="Workout finished" value={`+${XP_SESSION_BONUS}`} />
                {breakdown.planBonus > 0 ? (
                  <Line label="Every planned exercise done" value={`+${XP_PLAN_BONUS}`} />
                ) : null}
                {breakdown.streakBonus > 0 ? (
                  <Line
                    label={`${breakdown.streakDays}-day streak (+${breakdown.streakPercent}%)`}
                    value={`+${breakdown.streakBonus}`}
                  />
                ) : null}
              </View>

              <XpBar progress={levelProgress(reward.xpAfter)} />

              {reward.coinsEarned > 0 ? <CoinsEarned coins={reward.coinsEarned} /> : null}

              {reward.unlocked.length > 0 ? (
                <View style={styles.badges}>
                  <Text variant="heading">
                    {reward.unlocked.length === 1 ? 'Badge earned' : 'Badges earned'}
                  </Text>
                  {reward.unlocked.map((badge) => (
                    <View
                      key={badge.id}
                      accessible
                      accessibilityLabel={`${badge.name}. ${badge.description}`}
                      style={styles.badge}
                    >
                      <AchievementGlyph id={badge.id} earned />
                      <View style={styles.badgeText}>
                        <Text variant="label">{badge.name}</Text>
                        <Text variant="caption" color="textSecondary">
                          {badge.description}
                        </Text>
                      </View>
                    </View>
                  ))}
                </View>
              ) : null}

              <Button
                title={reward.leveledUp ? 'Continue' : 'Done'}
                onPress={reward.leveledUp ? () => setStep('levelup') : onDone}
              />
            </ScrollView>
          ) : (
            <View style={styles.body}>
              <Text variant="eyebrow" color="textSecondary" accessibilityRole="header">
                Level up
              </Text>
              <Text variant="display" accessibilityLiveRegion="polite">
                Level {reward.levelAfter}
              </Text>
              <Text color="textSecondary">
                {reward.levelAfter - reward.levelBefore > 1
                  ? `You gained ${reward.levelAfter - reward.levelBefore} levels.`
                  : `You went from level ${reward.levelBefore} to level ${reward.levelAfter}.`}{' '}
                Keep going.
              </Text>
              <XpBar progress={levelProgress(reward.xpAfter)} />
              {reward.coinsEarned > 0 ? <CoinsEarned coins={reward.coinsEarned} /> : null}
              <Button title="Continue" onPress={onDone} />
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  dialog: {
    width: '100%',
    maxWidth: 420,
    maxHeight: '90%',
    borderRadius: radius.lg,
    borderWidth: 1,
    overflow: 'hidden',
  },
  body: { padding: spacing.xl, gap: spacing.md },
  lines: { gap: spacing.xs },
  line: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md },
  lineLabel: { flex: 1 },
  top: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  topText: { flex: 1, gap: spacing.xs },
  coins: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  coinIcon: { width: 28, height: 28 },
  badges: { gap: spacing.sm },
  badge: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  badgeText: { flex: 1, gap: 2 },
});
