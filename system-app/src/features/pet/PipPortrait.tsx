import { StyleSheet, View } from 'react-native';

import { PetSprite } from '@/features/pet/PetSprite';
import type { PetView } from '@/features/pet/usePet';
import { radius, useTheme } from '@/theme';

// Normalize the visible portrait across the different amounts of transparent sprite padding.
const PORTRAIT_SIZE = { baby: 98, child: 86, teen: 75, adult: 70 } as const;
const DEFAULT_BOX = 72;

/** Pip as it looks right now, cropped into a rounded square. `box` is the side length in dp. */
export function PipPortrait({ view, box = DEFAULT_BOX }: { view: PetView; box?: number }) {
  const { colors } = useTheme();
  const scale = box / DEFAULT_BOX;
  const { pet, stage, mood } = view;
  return (
    <View
      style={[
        styles.box,
        {
          width: box,
          height: box,
          borderRadius: radius.md * scale,
          backgroundColor: colors.surfaceAlt,
        },
      ]}
    >
      <View style={{ position: 'absolute', bottom: 2 * scale }}>
        <PetSprite
          equipped={pet.equipped}
          name={pet.name}
          stage={stage}
          mood={mood}
          size={PORTRAIT_SIZE[stage] * scale}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({ box: { overflow: 'hidden', alignItems: 'center' } });
