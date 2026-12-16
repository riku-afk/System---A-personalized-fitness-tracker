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
        <View style={styles.sprite}>
          <PetSprite name={pet.name} stage={stage} mood={mood} size={72} />
        </View>
        <View style={styles.text}>
          <Text variant="heading" numberOfLines={1} style={styles.right}>
            {pet.name}
          </Text>
          <Text
            variant="caption"
            color={mood === 'hungry' || mood === 'sad' ? 'danger' : 'textSecondary'}
            style={styles.right}
          >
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
  card: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md },
  text: { flex: 1, alignItems: 'flex-end', gap: spacing.xs },
  // The artwork has empty margin around Pip; pull it in so the left gap matches the right one.
  sprite: { marginLeft: -spacing.lg },
  right: { textAlign: 'right' },
  coins: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  coin: { width: 18, height: 18 },
  visit: {
    alignSelf: 'flex-end',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderWidth: 1,
    borderRadius: 999,
  },
});
