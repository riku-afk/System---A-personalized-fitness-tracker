import { BundledImage } from '@/components/BundledImage';
import { StyleSheet, View } from 'react-native';

import { Button, ModalSheet, Text } from '@/components/ui';
import { itemDetails } from '@/features/pet/guideContent';
import { KIND_LABEL, type PetItem } from '@/features/pet/items';
import type { UseBlock } from '@/features/pet/pet';
import { spacing } from '@/theme';
import { petArt } from '../../../assets/system/pet';

/** One item up close: what it is for, how it works, what it costs, and a button to use it. */
export function ItemSheet({
  item,
  petName,
  block,
  busy,
  onUse,
  onClose,
}: {
  item: PetItem | null;
  petName: string;
  block: UseBlock;
  busy: boolean;
  onUse: () => void;
  onClose: () => void;
}) {
  if (!item)
    return (
      <ModalSheet visible={false} title="" onClose={onClose}>
        {null}
      </ModalSheet>
    );
  const details = itemDetails(item);
  return (
    <ModalSheet visible title={item.label} onClose={onClose}>
      <View style={styles.top}>
        <BundledImage
          source={petArt.items[item.id]}
          accessibilityLabel={item.label}
          style={styles.image}
          contentFit="contain"
        />
        <View style={styles.topText}>
          <Text variant="eyebrow" color="textSecondary">
            {KIND_LABEL[item.kind]}
          </Text>
          <View style={styles.price}>
            <BundledImage source={petArt.currency.coin} style={styles.coin} contentFit="contain" />
            <Text variant="heading">{item.price} coins</Text>
          </View>
        </View>
      </View>
      <Text>{details.what}</Text>
      <Text color="textSecondary">{details.how}</Text>
      {details.wait ? <Text color="textSecondary">{details.wait}</Text> : null}
      {!block.ok ? (
        <Text color="textSecondary" accessibilityLiveRegion="polite">
          {block.reason}.
        </Text>
      ) : null}
      <Button
        title={`Give to ${petName}`}
        onPress={onUse}
        disabled={!block.ok}
        loading={busy}
        accessibilityLabel={`Give ${item.label} to ${petName} for ${item.price} coins`}
      />
    </ModalSheet>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  topText: { flex: 1, gap: spacing.xs },
  image: { width: 88, height: 88 },
  price: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  coin: { width: 24, height: 24 },
});
