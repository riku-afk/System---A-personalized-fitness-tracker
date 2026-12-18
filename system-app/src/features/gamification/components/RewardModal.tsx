import { BundledImage } from '@/components/BundledImage';
import { playSfx } from '@/features/sound/sfx';
import { useEffect, useState, type ReactNode } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Modal,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Pip } from '@/components/Pip';
import { Button, Glyph, Text } from '@/components/ui';
import type { Reward } from '@/features/gamification/award';
import { Medal } from '@/features/gamification/components/Medal';
import { levelProgress } from '@/features/gamification/levels';
import { XP_PER_SET, XP_PLAN_BONUS, XP_SESSION_BONUS } from '@/features/gamification/xp';
import { useRewardStore } from '@/store/reward';
import { featurePanel, radius, spacing, useTheme } from '@/theme';
import { petArt } from '../../../../assets/system/pet';

const COUNT_MS = 1300;
const COUNT_DELAY_MS = 350;
const RINGS = [96, 150, 204, 258] as const;

/** Shows what the workout just finished earns. Mount once, inside the tabs layout. */
export function RewardModal() {
  const reward = useRewardStore((s) => s.reward);
  const dismiss = useRewardStore((s) => s.dismiss);
  if (!reward) return null;
  // Keyed so a new reward always starts from the top.
  return (
    <RewardDialog key={`${reward.xpBefore}-${reward.xpAfter}`} reward={reward} onDone={dismiss} />
  );
}

/** True when the user asked the OS for less motion. Unknown (false) until the OS answers. */
function useReduceMotion(): boolean {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    let live = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((v) => live && setReduce(v));
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduce);
    return () => {
      live = false;
      sub.remove();
    };
  }, []);
  return reduce;
}

/** 0 to 1 over `COUNT_MS`, easing out. Jumps straight to 1 for reduced motion. */
function useProgress(reduceMotion: boolean): Animated.Value {
  const [value] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduceMotion) {
      value.setValue(1);
      return;
    }
    const run = Animated.timing(value, {
      toValue: 1,
      duration: COUNT_MS,
      delay: COUNT_DELAY_MS,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    });
    run.start();
    return () => run.stop();
  }, [reduceMotion, value]);
  return value;
}

/** The XP number, counting up from 0 while the bar fills. */
function XpCount({ total, progress }: { total: number; progress: Animated.Value }) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const id = progress.addListener(({ value }) => setShown(Math.round(total * value)));
    return () => progress.removeListener(id);
  }, [progress, total]);
  return (
    <Text accessibilityLabel={`${total} experience points earned`} style={styles.xp}>
      <Text variant="display" color="primary" style={styles.xpNumber}>{`+${shown}`}</Text>
      <Text variant="label" color="textSecondary">{`  XP`}</Text>
    </Text>
  );
}

/** Rings that ripple out from behind Pip. */
function Ripples({ still }: { still: boolean }) {
  const { colors } = useTheme();
  const [values] = useState(() => RINGS.map(() => new Animated.Value(0)));

  useEffect(() => {
    if (still) return;
    const loops = values.map((v, i) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(i * 350),
          Animated.timing(v, {
            toValue: 1,
            duration: 2800,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.timing(v, { toValue: 0, duration: 0, useNativeDriver: true }),
        ]),
      ),
    );
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [still, values]);

  return (
    <>
      {RINGS.map((size, i) => (
        <Animated.View
          key={size}
          pointerEvents="none"
          style={[
            styles.ripple,
            {
              width: size,
              height: size,
              borderRadius: size / 2,
              borderColor: featurePanel.background,
              opacity: still
                ? 0.18
                : values[i].interpolate({ inputRange: [0, 0.25, 1], outputRange: [0, 0.5, 0] }),
              transform: [
                {
                  scale: still
                    ? 1
                    : values[i].interpolate({ inputRange: [0, 1], outputRange: [0.55, 1.15] }),
                },
              ],
            },
          ]}
        />
      ))}
      <View pointerEvents="none" style={[styles.glow, { backgroundColor: colors.primarySoft }]} />
    </>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.line}>
      <Text variant="caption" color="textSecondary" style={styles.lineLabel}>
        {label}
      </Text>
      <Text variant="caption" color="textSecondary" style={styles.lineValue}>
        {value}
      </Text>
    </View>
  );
}

function Tile({
  icon,
  value,
  label,
  spoken,
}: {
  icon: ReactNode;
  value: string;
  label: string;
  /** What a screen reader says, when "+14 Coins for Pip" would read badly. */
  spoken?: string;
}) {
  const { colors } = useTheme();
  return (
    <View
      accessible
      accessibilityLabel={spoken ?? `${value} ${label}`}
      style={[styles.tile, { backgroundColor: colors.surface, borderColor: colors.border }]}
    >
      {icon}
      <View>
        <Text variant="heading" style={styles.tileValue}>
          {value}
        </Text>
        <Text variant="caption" color="textSecondary">
          {label}
        </Text>
      </View>
    </View>
  );
}

function RewardDialog({ reward, onDone }: { reward: Reward; onDone: () => void }) {
  const { colors } = useTheme();
  const reduceMotion = useReduceMotion();
  const progress = useProgress(reduceMotion);
  const { breakdown } = reward;

  useEffect(() => {
    if (reward.leveledUp) playSfx('level-up');
    else if (reward.breakdown.total > 0) playSfx('coin');
  }, [reward]);

  const before = levelProgress(reward.xpBefore);
  const after = levelProgress(reward.xpAfter);
  // A level-up starts the bar over, so it fills from the start of the new level.
  const from = reward.leveledUp ? 0 : before.fraction;
  const width = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [`${Math.round(from * 100)}%`, `${Math.round(after.fraction * 100)}%`],
  });
  const toNext = after.xpForNext - after.xpIntoLevel;
  const streak = reward.patch?.streak.current ?? 0;

  return (
    <Modal visible transparent={false} animationType="fade" onRequestClose={onDone}>
      <SafeAreaView
        accessibilityViewIsModal
        style={[styles.screen, { backgroundColor: colors.background }]}
      >
        <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
          <View style={styles.art}>
            <Ripples still={reduceMotion} />
            <Pip pose="celebrate" height={196} decorative={false} />
          </View>

          <Text variant="eyebrow" color="primary" accessibilityRole="header">
            Workout saved
          </Text>
          <Text variant="display" style={styles.title}>
            Workout complete.
          </Text>
          <Text color="textSecondary">
            {`${breakdown.sets} ${breakdown.sets === 1 ? 'set' : 'sets'} logged`}
          </Text>

          <View
            style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}
          >
            <View style={styles.cardTop}>
              <XpCount total={breakdown.total} progress={progress} />
              <Text
                variant="label"
                color={reward.leveledUp ? 'primary' : 'textSecondary'}
                accessibilityLiveRegion="polite"
              >
                {reward.leveledUp
                  ? `Level up · Level ${reward.levelAfter}`
                  : `Level ${after.level}`}
              </Text>
            </View>
            <View
              accessible
              accessibilityRole="progressbar"
              accessibilityLabel={`Level ${after.level} progress`}
              accessibilityValue={{ min: 0, max: after.xpForNext, now: after.xpIntoLevel }}
              style={[styles.track, { backgroundColor: colors.surfaceAlt }]}
            >
              <Animated.View style={[styles.fill, { backgroundColor: colors.primary, width }]} />
            </View>
            <View style={styles.cardTop}>
              <Text variant="caption" color="textSecondary">
                {`${after.xpIntoLevel} / ${after.xpForNext} XP`}
              </Text>
              <Text variant="caption" color="textSecondary">
                {`${toNext} to level ${after.level + 1}`}
              </Text>
            </View>

            <View style={[styles.lines, { borderTopColor: colors.border }]}>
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
          </View>

          <View style={styles.tiles}>
            {reward.coinsEarned > 0 ? (
              <Tile
                icon={
                  <BundledImage
                    source={petArt.currency.coin}
                    style={styles.coin}
                    accessibilityIgnoresInvertColors
                  />
                }
                value={`+${reward.coinsEarned}`}
                label="Coins for Pip"
                spoken={`${reward.coinsEarned} coins earned for Pip`}
              />
            ) : null}
            {streak > 0 ? (
              <Tile
                icon={<Glyph name="flame" size={26} color={colors.warning} strokeWidth={2} />}
                value={`${streak} ${streak === 1 ? 'day' : 'days'}`}
                label="Streak"
              />
            ) : null}
          </View>

          {reward.unlocked.map((badge) => (
            <View
              key={badge.id}
              accessible
              accessibilityLabel={`Badge unlocked: ${badge.name}. ${badge.description}`}
              style={[
                styles.badge,
                { backgroundColor: colors.primarySoft, borderColor: colors.primary },
              ]}
            >
              <Medal id={badge.id} earned size={56} />
              <View style={styles.badgeText}>
                <Text variant="eyebrow" color="primary">
                  Badge unlocked
                </Text>
                <Text variant="label" style={styles.badgeName}>
                  {badge.name}
                </Text>
                <Text variant="caption" color="textSecondary">
                  {badge.description}
                </Text>
              </View>
            </View>
          ))}
        </ScrollView>

        <View style={styles.cta}>
          <Button title="Continue" onPress={onDone} />
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  body: {
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xl,
    paddingBottom: spacing.lg,
  },
  art: {
    width: 260,
    height: 230,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  ripple: { position: 'absolute', borderWidth: 2 },
  glow: { position: 'absolute', width: 180, height: 180, borderRadius: 90, opacity: 0.6 },
  title: { textAlign: 'center' },
  card: {
    width: '100%',
    gap: spacing.sm,
    padding: spacing.lg,
    borderRadius: radius.card,
    borderWidth: 1,
    marginTop: spacing.md,
  },
  cardTop: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  xp: { flexShrink: 1 },
  xpNumber: { fontVariant: ['tabular-nums'] },
  track: { height: 10, borderRadius: radius.pill, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.pill },
  lines: { gap: 2, marginTop: spacing.sm, paddingTop: spacing.sm, borderTopWidth: 1 },
  line: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md },
  lineLabel: { flex: 1 },
  lineValue: { fontVariant: ['tabular-nums'] },
  tiles: { flexDirection: 'row', gap: spacing.sm, width: '100%' },
  tile: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
  },
  tileValue: { fontWeight: '800' },
  coin: { width: 28, height: 28 },
  badge: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.card,
    borderWidth: 1,
  },
  badgeText: { flex: 1, gap: 1 },
  badgeName: { fontSize: 17 },
  cta: { paddingHorizontal: spacing.xl, paddingBottom: spacing.lg, paddingTop: spacing.sm },
});
