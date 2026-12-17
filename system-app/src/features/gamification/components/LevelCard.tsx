import { StyleSheet, View } from 'react-native';

import { Card, Ring, Text } from '@/components/ui';
import type { LevelProgress } from '@/features/gamification/levels';
import { nextStage, STAGE_FROM_LEVEL } from '@/features/pet/pet';
import { PipPortrait } from '@/features/pet/PipPortrait';
import { usePet } from '@/features/pet/usePet';
import { spacing, useTheme } from '@/theme';

/** Level, how far through it you are, and when Pip grows up next. */
export function LevelCard({ progress }: { progress: LevelProgress }) {
  const { colors } = useTheme();
  const pet = usePet();
  const upcoming = pet ? nextStage(pet.stage) : null;
  const toGo = upcoming ? Math.max(0, STAGE_FROM_LEVEL[upcoming] - progress.level) : 0;

  return (
    <Card style={styles.card}>
      <View style={styles.top}>
        <Ring
          size={108}
          stroke={9}
          fraction={progress.fraction}
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel={`Level ${progress.level} progress`}
          accessibilityValue={{
            min: 0,
            max: progress.xpForNext,
            now: Math.min(progress.xpForNext, progress.xpIntoLevel),
          }}
        >
          <Text variant="eyebrow" color="textSecondary" style={styles.ringLabel}>
            Level
          </Text>
          <Text variant="display" adjustsFontSizeToFit numberOfLines={1} style={styles.ringNumber}>
            {progress.level}
          </Text>
        </Ring>
        <View style={styles.text}>
          <Text variant="eyebrow" color="textSecondary">
            Current level
          </Text>
          <Text variant="title" accessibilityRole="header">
            Level {progress.level}
          </Text>
          <Text color="textSecondary">
            {progress.xpIntoLevel} / {progress.xpForNext} XP
          </Text>
        </View>
      </View>

      {pet ? (
        <View style={[styles.grow, { borderTopColor: colors.border }]}>
          <PipPortrait view={pet} box={40} />
          <Text variant="caption" color="textSecondary" style={styles.growText}>
            {upcoming ? (
              <>
                <Text variant="caption" style={styles.bold}>
                  {pet.pet.name} grows up at level {STAGE_FROM_LEVEL[upcoming]}.
                </Text>{' '}
                {toGo === 1 ? '1 level to go.' : `${toGo} levels to go.`}
              </>
            ) : (
              <Text variant="caption" style={styles.bold}>
                {pet.pet.name} is fully grown.
              </Text>
            )}
          </Text>
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.lg, padding: spacing.xl - 4 },
  top: { flexDirection: 'row', alignItems: 'center', gap: spacing.xl - 4 },
  text: { flex: 1, gap: spacing.xs },
  ringLabel: { fontSize: 9, letterSpacing: 1.2, marginBottom: -4 },
  ringNumber: { fontSize: 38, lineHeight: 42 },
  grow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderTopWidth: 1,
    paddingTop: spacing.md,
  },
  growText: { flex: 1 },
  bold: { fontWeight: '700' },
});
