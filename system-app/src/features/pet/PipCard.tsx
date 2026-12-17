import { BundledImage } from '@/components/BundledImage';
import { Pressable, StyleSheet, View } from 'react-native';

import { Card, Text } from '@/components/ui';
import { outfitDescription } from './Accessories';
import { PetSprite } from '@/features/pet/PetSprite';
import { usePet } from '@/features/pet/usePet';
import { radius, spacing, useTheme } from '@/theme';
import { petArt } from '../../../assets/system/pet';

// Normalize the visible portrait across the different amounts of transparent sprite padding.
const PORTRAIT_SIZE = { baby: 98, child: 86, teen: 75, adult: 70 } as const;

const MOOD_LINE = {
  happy: 'Feeling great',
  neutral: 'Doing fine',
  hungry: 'Hungry',
  sad: 'Feeling down',
} as const;

/** Home card: Pip as it looks right now, its mood and the coin balance. Opens the Pip screen. */
export function PipCard({ onOpen }: { onOpen: () => void }) {
  const { colors } = useTheme();
  const view = usePet();
  if (!view) return null;
  const { pet, stage, mood, coins } = view;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${pet.name}. ${MOOD_LINE[mood]}. ${coins} coins. ${outfitDescription(pet.equipped) ? `Wearing ${outfitDescription(pet.equipped)}. ` : ''}Open Pip`}
      onPress={onOpen}
    >
      <Card style={styles.card}>
        <View style={[styles.portrait, { backgroundColor: colors.surfaceAlt }]}>
          <View style={styles.art}>
            <PetSprite
              equipped={pet.equipped}
              name={pet.name}
              stage={stage}
              mood={mood}
              size={PORTRAIT_SIZE[stage]}
            />
          </View>
        </View>
        <View style={styles.text}>
          <Text variant="heading" numberOfLines={2}>
            {pet.name}
          </Text>
          <Text
            variant="caption"
            color={mood === 'hungry' || mood === 'sad' ? 'danger' : 'textSecondary'}
          >
            {MOOD_LINE[mood]}
          </Text>
          <View style={styles.coins}>
            <BundledImage source={petArt.currency.coin} style={styles.coin} contentFit="contain" />
            <Text variant="label">{coins} coins</Text>
          </View>
        </View>
        <View style={[styles.visit, { borderColor: colors.primary }]}>
          <Text variant="label" style={{ color: colors.primary }}>
            Visit
          </Text>
        </View>
      </Card>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md },
  text: { flex: 1, minWidth: 0, gap: spacing.xs },
  portrait: {
    width: 72,
    height: 72,
    borderRadius: radius.md,
    overflow: 'hidden',
    alignItems: 'center',
  },
  art: { position: 'absolute', bottom: 2 },
  coins: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  coin: { width: 18, height: 18 },
  visit: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xs,
    borderWidth: 1,
    borderRadius: radius.pill,
  },
});
