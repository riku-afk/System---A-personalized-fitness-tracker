import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, Card, Screen, Text } from '@/components/ui';
import { Avatar } from '@/features/avatars/components/Avatar';
import { authErrorMessage } from '@/features/auth/errors';
import {
  daysForLevel,
  EXPERIENCE_LEVELS,
  LEVEL_COPY,
  recommendedPresets,
  type ExperienceLevel,
} from '@/features/onboarding/experience';
import { emptyWeekPlan } from '@/features/plan/anatomy';
import { applyWeekToPlan } from '@/features/splits/api';
import type { Preset } from '@/features/splits/presets';
import { summarizeSplit, formatSummary, weekFromSplitDays } from '@/features/splits/logic';
import { showError, showSuccess } from '@/lib/toast';
import { useAuthStore } from '@/store/auth';
import { useAvatarId } from '@/store/avatar';
import { useOnboardingStore } from '@/store/onboarding';
import { radius, spacing, useTheme } from '@/theme';
import { PressableScale } from '@/components/ui/PressableScale';

/**
 * The walkthrough after registering: who the user is, what best describes them, and a
 * starting split that fits that. Everything here can be skipped.
 */
export default function OnboardingScreen() {
  const uid = useAuthStore((s) => s.user?.uid);
  const username = useAuthStore((s) => s.profile?.username ?? '');
  const avatar = useAvatarId(uid);
  const [level, setLevel] = useState<ExperienceLevel | null>(null);
  const [step, setStep] = useState<'level' | 'split'>('level');
  const [applying, setApplying] = useState<string | null>(null);

  const finish = (chosen: ExperienceLevel | null) => {
    if (uid && chosen) useOnboardingStore.getState().setLevel(uid, chosen);
    useOnboardingStore.getState().finish();
  };

  const startWith = async (preset: Preset) => {
    if (!uid || !level) return;
    setApplying(preset.id);
    try {
      const week = weekFromSplitDays(daysForLevel(preset, level));
      await applyWeekToPlan(uid, week, emptyWeekPlan(), `${preset.name} (${level})`);
      showSuccess('Your plan is ready', `${preset.name} is now your weekly plan.`);
      finish(level);
    } catch (error) {
      showError('Could not set up your plan', authErrorMessage(error));
      setApplying(null);
    }
  };

  return (
    <Screen>
      <View style={styles.who}>
        <Avatar id={avatar} size={96} />
        <Text variant="heading" accessibilityLabel={`Signed in as ${username}`}>
          {username}
        </Text>
      </View>

      {step === 'level' ? (
        <>
          <View style={styles.heading}>
            <Text variant="title" accessibilityRole="header" style={styles.center}>
              What best describes you?
            </Text>
            <Text color="textSecondary" style={styles.center}>
              We use this to pick the workouts that fit you best.
            </Text>
          </View>

          <View style={styles.cards} accessibilityRole="radiogroup">
            {EXPERIENCE_LEVELS.map((option) => (
              <LevelCard
                key={option}
                level={option}
                selected={level === option}
                onSelect={() => setLevel(option)}
              />
            ))}
          </View>

          <Button title="Continue" disabled={level === null} onPress={() => setStep('split')} />
          <Button title="Skip for now" variant="ghost" onPress={() => finish(level)} />
        </>
      ) : level ? (
        <>
          <View style={styles.heading}>
            <Text variant="title" accessibilityRole="header" style={styles.center}>
              Pick a starting split
            </Text>
            <Text color="textSecondary" style={styles.center}>
              {LEVEL_COPY[level].splitsNote}
            </Text>
          </View>

          <View style={styles.cards}>
            {recommendedPresets(level).map((preset, index) => {
              const days = daysForLevel(preset, level);
              return (
                <Card key={preset.id}>
                  <Text variant="eyebrow" color="textSecondary">
                    {index === 0 ? 'Best fit' : 'Also good'} · {preset.daysPerWeek} days a week
                  </Text>
                  <Text variant="heading">{preset.name}</Text>
                  <Text color="textSecondary">{preset.description}</Text>
                  <Text variant="caption" color="textSecondary">
                    {formatSummary(summarizeSplit(days))}
                  </Text>
                  <Button
                    title="Start with this"
                    variant={index === 0 ? 'primary' : 'secondary'}
                    loading={applying === preset.id}
                    disabled={applying !== null}
                    onPress={() => void startWith(preset)}
                  />
                </Card>
              );
            })}
          </View>

          <Button
            title="Back"
            variant="ghost"
            disabled={applying !== null}
            onPress={() => setStep('level')}
          />
          <Button
            title="I will build my own plan"
            variant="ghost"
            disabled={applying !== null}
            onPress={() => finish(level)}
          />
        </>
      ) : null}
    </Screen>
  );
}

function LevelCard({
  level,
  selected,
  onSelect,
}: {
  level: ExperienceLevel;
  selected: boolean;
  onSelect: () => void;
}) {
  const { colors } = useTheme();
  const copy = LEVEL_COPY[level];
  return (
    <PressableScale
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={`${copy.label}. ${copy.tagline}. ${copy.summary}`}
      onPress={onSelect}
      style={[
        styles.levelCard,
        {
          backgroundColor: selected ? colors.surfaceAlt : colors.surface,
          borderColor: selected ? colors.primary : colors.borderStrong,
          borderWidth: selected ? 2 : 1,
        },
      ]}
    >
      <View style={styles.levelHeader}>
        <View style={styles.levelTitle}>
          <Text variant="heading">{copy.label}</Text>
          <Text variant="label" color="textSecondary">
            {copy.tagline}
          </Text>
        </View>
        <View
          style={[
            styles.radio,
            { borderColor: selected ? colors.primary : colors.borderStrong },
            selected && { backgroundColor: colors.primary },
          ]}
        />
      </View>
      <Text color="textSecondary">{copy.summary}</Text>
      <View style={styles.points}>
        {copy.points.map((point) => (
          <Text key={point} variant="caption" color="textSecondary">
            • {point}
          </Text>
        ))}
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  who: { alignItems: 'center', gap: spacing.sm },
  heading: { gap: spacing.xs },
  center: { textAlign: 'center' },
  cards: { gap: spacing.md },
  levelCard: { borderRadius: radius.lg, padding: spacing.lg, gap: spacing.xs },
  levelHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  levelTitle: { flex: 1, gap: 2 },
  radio: { width: 22, height: 22, borderRadius: radius.pill, borderWidth: 2 },
  points: { gap: 2, marginTop: spacing.xs },
});
