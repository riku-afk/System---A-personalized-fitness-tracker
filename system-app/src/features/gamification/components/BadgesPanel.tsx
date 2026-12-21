import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Card, Chip, ModalSheet, Text } from '@/components/ui';
import {
  ACHIEVEMENTS,
  achievementProgress,
  type AchievementDef,
  type AchievementSnapshot,
} from '@/features/gamification/achievements';
import { earnedOn } from '@/features/gamification/badgeText';
import { Medal } from '@/features/gamification/components/Medal';
import { ProgressBar } from '@/features/gamification/components/ProgressBar';
import { radius, spacing, useTheme } from '@/theme';
import { PressableScale } from '@/components/ui/PressableScale';

type Filter = 'all' | 'earned' | 'todo';

const FILTERS: readonly { value: Filter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'earned', label: 'Earned' },
  { value: 'todo', label: 'In progress' },
];

const fraction = (def: AchievementDef, snapshot: AchievementSnapshot) => {
  const p = achievementProgress(def, snapshot);
  return p ? p.value / p.goal : 0;
};

/** Earned first (newest at the top), then the ones closest to done. */
export function sortBadges(
  earned: Readonly<Record<string, string>>,
  snapshot: AchievementSnapshot,
): AchievementDef[] {
  return [...ACHIEVEMENTS].sort((a, b) => {
    const ea = a.id in earned;
    const eb = b.id in earned;
    if (ea !== eb) return ea ? -1 : 1;
    if (ea && eb) return earned[b.id].localeCompare(earned[a.id]);
    return fraction(b, snapshot) - fraction(a, snapshot);
  });
}

/** The status line under a badge's name: the date earned, "87/100", or "Locked". */
function status(
  def: AchievementDef,
  earnedDate: string | undefined,
  snapshot: AchievementSnapshot,
) {
  if (earnedDate) return earnedOn(earnedDate);
  const p = achievementProgress(def, snapshot);
  return p ? `${p.value.toLocaleString('en-US')}/${p.goal.toLocaleString('en-US')}` : 'Locked';
}

function BadgeDetail({
  def,
  earnedDate,
  snapshot,
  onClose,
}: {
  def: AchievementDef | null;
  earnedDate: string | undefined;
  snapshot: AchievementSnapshot;
  onClose: () => void;
}) {
  const p = def ? achievementProgress(def, snapshot) : null;
  return (
    <ModalSheet visible={def !== null} title={def?.name ?? ''} onClose={onClose}>
      {def ? (
        <View style={styles.detail}>
          <Medal
            id={def.id}
            earned={earnedDate !== undefined}
            fraction={p ? p.value / p.goal : 0}
            size={112}
          />
          <Text color="textSecondary" style={styles.center}>
            {def.description}
          </Text>
          {earnedDate ? (
            <Text variant="label" color="success">
              {earnedOn(earnedDate)}
            </Text>
          ) : p ? (
            <View style={styles.detailBar}>
              <ProgressBar
                value={p.value}
                goal={p.goal}
                accessibilityLabel={`${def.name} progress`}
              />
              <Text variant="label" color="textSecondary" style={styles.center}>
                {p.value.toLocaleString('en-US')} / {p.goal.toLocaleString('en-US')}
              </Text>
            </View>
          ) : (
            <Text variant="label" color="textSecondary">
              Earned by how a single workout goes.
            </Text>
          )}
        </View>
      ) : null}
    </ModalSheet>
  );
}

export interface BadgesPanelProps {
  earned: Readonly<Record<string, string>>;
  snapshot: AchievementSnapshot;
}

/** Every badge as a grid of medals with a filter. Tap one for its detail. */
export function BadgesPanel({ earned, snapshot }: BadgesPanelProps) {
  const { colors } = useTheme();
  const [filter, setFilter] = useState<Filter>('all');
  const [open, setOpen] = useState<AchievementDef | null>(null);

  const count = ACHIEVEMENTS.filter((a) => a.id in earned).length;
  const list = sortBadges(earned, snapshot).filter(
    (a) => filter === 'all' || (filter === 'earned') === a.id in earned,
  );

  return (
    <>
      <Card>
        <View style={styles.summary}>
          <Text
            variant="display"
            accessibilityLabel={`${count} of ${ACHIEVEMENTS.length} badges earned`}
          >
            {count}
            <Text variant="heading" color="textSecondary">{`/${ACHIEVEMENTS.length}`}</Text>
          </Text>
          <View style={styles.summaryBar}>
            <ProgressBar
              value={count}
              goal={ACHIEVEMENTS.length}
              accessibilityLabel="Badges earned"
            />
          </View>
        </View>
      </Card>

      <View
        style={styles.filters}
        accessibilityRole="radiogroup"
        accessibilityLabel="Filter badges"
      >
        {FILTERS.map((f) => (
          <Chip
            key={f.value}
            label={f.label}
            tone={filter === f.value ? 'accent' : 'neutral'}
            selected={filter === f.value}
            onPress={() => setFilter(f.value)}
          />
        ))}
      </View>

      {list.length === 0 ? (
        <Card>
          <Text variant="label">
            {filter === 'earned' ? 'No achievements yet' : 'Every badge earned'}
          </Text>
          <Text color="textSecondary">
            {filter === 'earned'
              ? 'Finish a workout to earn your first badge. Earned badges show up here.'
              : `You have earned all ${ACHIEVEMENTS.length} badges.`}
          </Text>
        </Card>
      ) : (
        <View style={styles.grid}>
          {list.map((def) => {
            const date = earned[def.id];
            const p = achievementProgress(def, snapshot);
            return (
              <PressableScale
                key={def.id}
                accessibilityRole="button"
                accessibilityLabel={`${def.name}. ${def.description} ${
                  date ? earnedOn(date) : p ? `${p.value} of ${p.goal}` : 'Not earned yet'
                }`}
                onPress={() => setOpen(def)}
                style={({ pressed }) => [
                  styles.tile,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                  pressed && styles.pressed,
                ]}
              >
                <Medal
                  id={def.id}
                  earned={date !== undefined}
                  fraction={p ? p.value / p.goal : 0}
                />
                <Text
                  variant="label"
                  color={date ? 'text' : 'textSecondary'}
                  style={styles.center}
                  numberOfLines={2}
                >
                  {def.name}
                </Text>
                <Text
                  variant="caption"
                  color="textSecondary"
                  style={styles.center}
                  numberOfLines={1}
                >
                  {status(def, date, snapshot)}
                </Text>
              </PressableScale>
            );
          })}
        </View>
      )}

      <BadgeDetail
        def={open}
        earnedDate={open ? earned[open.id] : undefined}
        snapshot={snapshot}
        onClose={() => setOpen(null)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  summary: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  summaryBar: { flex: 1 },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm + 2 },
  tile: {
    flexBasis: '30%',
    flexGrow: 1,
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.lg + 2,
    borderWidth: 1,
  },
  pressed: { opacity: 0.8 },
  center: { textAlign: 'center' },
  detail: { alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md },
  detailBar: { alignSelf: 'stretch', gap: spacing.sm },
});
