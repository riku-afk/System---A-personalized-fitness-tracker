import { BundledImage } from '@/components/BundledImage';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Button, ModalSheet, Text } from '@/components/ui';
import { guideCards, type GuideArt } from '@/features/pet/guideContent';
import { ITEMS } from '@/features/pet/items';
import { PetSprite } from '@/features/pet/PetSprite';
import { STAGE_FROM_LEVEL, STAGES, type PetMood, type PetStage } from '@/features/pet/pet';
import { radius, spacing, useTheme } from '@/theme';
import { itemLabels, petArt } from '../../../assets/system/pet';

const MOODS: PetMood[] = ['happy', 'neutral', 'hungry', 'sad'];

function Art({ art, name, stage }: { art: GuideArt; name: string; stage: PetStage }) {
  if (art === 'pip') {
    return <PetSprite name={name} stage={stage} mood="happy" size={170} />;
  }
  if (art === 'coin') {
    return (
      <BundledImage
        source={petArt.currency.coin}
        accessibilityLabel={itemLabels.coin}
        style={styles.bigCoin}
        contentFit="contain"
      />
    );
  }
  if (art === 'moods') {
    return (
      <View style={styles.row}>
        {MOODS.map((mood) => (
          <View key={mood} style={styles.cell}>
            <BundledImage
              source={petArt[stage][mood]}
              accessibilityLabel={`${name}, ${mood}`}
              style={styles.small}
              contentFit="contain"
            />
            <Text variant="caption" color="textSecondary">
              {mood[0].toUpperCase() + mood.slice(1)}
            </Text>
          </View>
        ))}
      </View>
    );
  }
  if (art === 'items') {
    return (
      <View style={[styles.row, styles.tight]}>
        {ITEMS.map((item) => (
          <View key={item.id} style={styles.cell}>
            <BundledImage
              source={petArt.items[item.id]}
              accessibilityLabel={itemLabels[item.id]}
              style={styles.tiny}
              contentFit="contain"
            />
            <Text variant="caption" color="textSecondary">
              {item.price} coins
            </Text>
          </View>
        ))}
      </View>
    );
  }
  return (
    <View style={styles.row}>
      {STAGES.map((each) => (
        <View key={each} style={styles.cell}>
          <BundledImage
            source={petArt[each].neutral}
            accessibilityLabel={`${name} as a ${each}`}
            style={styles.small}
            contentFit="contain"
          />
          <Text variant="caption" color="textSecondary">
            Level {STAGE_FROM_LEVEL[each]}
          </Text>
        </View>
      ))}
    </View>
  );
}

export interface CareGuideProps {
  visible: boolean;
  name: string;
  stage: PetStage;
  /** The card to open on, 0 to 4. */
  startAt?: number;
  /** Called on Done, Skip, and when the sheet is dismissed. */
  onClose: () => void;
}

/** "How to look after Pip": five cards, shown on the first visit and from the "?" button. */
export function CareGuide({ visible, name, stage, startAt = 0, onClose }: CareGuideProps) {
  return (
    <ModalSheet visible={visible} title="How to look after Pip" onClose={onClose} tall>
      {/* Mounted only while open, so it always starts on the right card. */}
      {visible ? (
        <GuideSteps name={name} stage={stage} startAt={startAt} onClose={onClose} />
      ) : null}
    </ModalSheet>
  );
}

function GuideSteps({
  name,
  stage,
  startAt,
  onClose,
}: Pick<CareGuideProps, 'name' | 'stage' | 'onClose'> & { startAt: number }) {
  const { colors } = useTheme();
  const cards = guideCards(name);
  const [index, setIndex] = useState(Math.min(Math.max(startAt, 0), cards.length - 1));
  const card = cards[index];
  const last = index === cards.length - 1;

  return (
    <View style={styles.fill}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.art}>
          <Art art={card.art} name={name} stage={stage} />
        </View>
        <Text
          variant="eyebrow"
          color="textSecondary"
          accessibilityLabel={`Step ${index + 1} of ${cards.length}`}
        >
          {index + 1} of {cards.length}
        </Text>
        <Text variant="title" accessibilityRole="header" accessibilityLiveRegion="polite">
          {card.title}
        </Text>
        {card.body.map((paragraph) => (
          <Text key={paragraph} color="textSecondary">
            {paragraph}
          </Text>
        ))}
      </ScrollView>
      <View style={styles.dots} accessibilityElementsHidden importantForAccessibility="no">
        {cards.map((each, i) => (
          <View
            key={each.id}
            style={[styles.dot, { backgroundColor: i === index ? colors.primary : colors.border }]}
          />
        ))}
      </View>
      <View style={styles.buttons}>
        {index > 0 ? (
          <Button
            title="Back"
            variant="secondary"
            onPress={() => setIndex(index - 1)}
            style={styles.button}
          />
        ) : (
          <Button title="Skip" variant="ghost" onPress={onClose} style={styles.button} />
        )}
        <Button
          title={last ? 'Done' : 'Next'}
          onPress={last ? onClose : () => setIndex(index + 1)}
          style={styles.button}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, gap: spacing.md },
  content: { gap: spacing.md, paddingBottom: spacing.md },
  art: { alignItems: 'center', justifyContent: 'center', minHeight: 170, paddingTop: spacing.md },
  row: { flexDirection: 'row', justifyContent: 'center', gap: spacing.md },
  tight: { gap: spacing.sm },
  cell: { alignItems: 'center', gap: spacing.xs },
  small: { width: 72, height: 72, borderRadius: radius.md },
  tiny: { width: 46, height: 46 },
  bigCoin: { width: 120, height: 120 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: spacing.sm },
  dot: { width: 8, height: 8, borderRadius: 4 },
  buttons: { flexDirection: 'row', gap: spacing.md },
  button: { flex: 1 },
});
