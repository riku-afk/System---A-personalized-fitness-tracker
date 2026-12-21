import { StyleSheet, View } from 'react-native';

import { Card, Glyph, Text } from '@/components/ui';
import { outfitDescription } from './Accessories';
import { PipPortrait } from '@/features/pet/PipPortrait';
import { usePet } from '@/features/pet/usePet';
import { radius, spacing, useTheme } from '@/theme';
import { ITEMS } from '@/features/pet/items';
import { PressableScale } from '@/components/ui/PressableScale';

const MOOD_LINE = {
  happy: 'Feeling great',
  neutral: 'Doing fine',
  hungry: 'Hungry',
  sad: 'Feeling down',
} as const;

const MEAL = ITEMS.find((item) => item.id === 'oats') ?? ITEMS[0];

/**
 * Home row: Pip as it looks right now and what it needs. A hungry or sad Pip gets a Feed button,
 * otherwise the row just opens the Pip screen.
 */
export function PipCard({ onOpen }: { onOpen: () => void }) {
  const { colors } = useTheme();
  const view = usePet();
  if (!view) return null;
  const { pet, mood, coins } = view;
  const needsCare = mood === 'hungry' || mood === 'sad';
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={`${pet.name}. ${MOOD_LINE[mood]}. ${coins} coins. ${outfitDescription(pet.equipped) ? `Wearing ${outfitDescription(pet.equipped)}. ` : ''}Open Pip`}
      onPress={onOpen}
    >
      <Card style={styles.card}>
        <PipPortrait view={view} />
        <View style={styles.text}>
          <Text variant="heading" numberOfLines={1}>
            {pet.name}
          </Text>
          <Text variant="caption" color={needsCare ? 'warning' : 'textSecondary'} numberOfLines={2}>
            {needsCare
              ? `${MOOD_LINE[mood]}. ${MEAL.label} is ${MEAL.price} coins.`
              : `${MOOD_LINE[mood]}`}
          </Text>
        </View>
        {needsCare ? (
          <View style={[styles.feed, { backgroundColor: colors.primary }]}>
            <Text variant="label" style={{ color: colors.onPrimary }}>
              Feed
            </Text>
          </View>
        ) : (
          <Glyph name="chevronRight" size={20} color={colors.textSecondary} />
        )}
      </Card>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md },
  text: { flex: 1, minWidth: 0, gap: spacing.xs },
  feed: {
    minHeight: 34,
    paddingHorizontal: spacing.md + 2,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
