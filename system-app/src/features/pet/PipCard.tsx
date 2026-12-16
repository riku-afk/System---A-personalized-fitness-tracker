import { Image } from 'expo-image';
import { Pressable, StyleSheet, View } from 'react-native';

import { Card, Text } from '@/components/ui';
import { PetSprite } from '@/features/pet/PetSprite';
import { usePet } from '@/features/pet/usePet';
import { spacing, useTheme } from '@/theme';
import { petArt } from '../../../assets/system/pet';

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
      accessibilityLabel={`${pet.name}. ${MOOD_LINE[mood]}. ${coins} coins. Open Pip`}
      onPress={onOpen}
    >
      <Card style={styles.card}>
        <PetSprite name={pet.name} stage={stage} mood={mood} size={96} />
        <View style={styles.text}>
          <Text variant="heading" numberOfLines={1}>
            {pet.name}
          </Text>
          <Text color={mood === 'hungry' || mood === 'sad' ? 'danger' : 'textSecondary'}>
            {MOOD_LINE[mood]}
          </Text>
          <View style={styles.coins}>
            <Image source={petArt.currency.coin} style={styles.coin} contentFit="contain" />
            <Text variant="label">{coins} coins</Text>
          </View>
          <View style={[styles.visit, { borderColor: colors.primary }]}>
            <Text variant="label" style={{ color: colors.primary }}>
              Visit
            </Text>
          </View>
        </View>
      </Card>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  text: { flex: 1, gap: spacing.xs },
  coins: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  coin: { width: 18, height: 18 },
  visit: {
    alignSelf: 'flex-start',
    marginTop: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderWidth: 1,
    borderRadius: 999,
  },
});
