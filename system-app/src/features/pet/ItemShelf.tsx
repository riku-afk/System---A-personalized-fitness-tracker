import { BundledImage } from '@/components/BundledImage';
import { useEffect, useRef, type RefObject } from 'react';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
  type AccessibilityActionEvent,
} from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';

import { Card, Text, useScreenScroll, type ViewHandle } from '@/components/ui';
import { playSfx } from '@/features/sound/sfx';
import { effectText, ITEMS, type PetItem } from '@/features/pet/items';
import { canUseItem, type Pet } from '@/features/pet/pet';
import { useItemDrag, type ItemDrag } from '@/features/pet/useItemDrag';
import { radius, spacing, useTheme } from '@/theme';
import { petArt } from '../../../assets/system/pet';

/** How long the finger rests on an item before it lifts off the shelf, so scrolling still works. */
const HOLD_MS = 160;
const GHOST = 64;

const GROUPS = [
  { title: 'Food', matches: (item: PetItem) => item.kind === 'food' },
  { title: 'Play & care', matches: (item: PetItem) => item.kind !== 'food' },
] as const;

/** "+50 fullness" or "+25 happiness". */
const perk = (item: PetItem) =>
  item.kind === 'food' ? `+${item.fullness} fullness` : `+${item.happiness} happiness`;

export interface ItemShelfProps {
  pet: Pet;
  coins: number;
  now: number;
  busy: boolean;
  /** What counts as Pip: dropping an item on this view gives it. */
  target: RefObject<ViewHandle | null>;
  onDetails: (item: PetItem) => void;
  /** Gives the item. Also what a screen reader's "Give" action does. */
  onGive: (item: PetItem) => void;
  /** True while a dragged item is over Pip. */
  onHoverChange: (hover: boolean) => void;
}

/**
 * Food, play and care in one row that scrolls sideways, so Pip stays on screen above it. Press
 * and hold an item, then drag it onto Pip to give it.
 */
export function ItemShelf({
  pet,
  coins,
  now,
  busy,
  target,
  onDetails,
  onGive,
  onHoverChange,
}: ItemShelfProps) {
  const { fontScale } = useWindowDimensions();
  const area = useRef<ViewHandle>(null);
  const { setScrollLocked } = useScreenScroll();
  // Dragging an item must not also scroll the page (or the shelf) under the finger.
  const drag = useItemDrag({
    target,
    area,
    onDrop: onGive,
    onActiveChange: setScrollLocked,
    onLift: () => playSfx('pickup'),
    onReturn: () => playSfx('drop'),
  });
  useEffect(() => () => setScrollLocked(false), [setScrollLocked]);
  const tileWidth = 116 * Math.max(1, fontScale);

  useEffect(() => onHoverChange(drag.hover), [drag.hover, onHoverChange]);

  return (
    <View style={styles.wrap}>
      <View style={styles.heading}>
        <Text variant="title" accessibilityRole="header">
          Shop
        </Text>
        <Text variant="caption" color="textSecondary" style={styles.hint}>
          Press, hold and drag an item onto {pet.name}.
        </Text>
      </View>
      <ScrollView
        horizontal
        scrollEnabled={drag.item === null}
        directionalLockEnabled
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.shelf}
      >
        {GROUPS.map((group) => (
          <View key={group.title} style={styles.group}>
            <Text variant="eyebrow" color="textSecondary" accessibilityRole="header">
              {group.title}
            </Text>
            <View style={styles.tiles}>
              {ITEMS.filter(group.matches).map((item) => (
                <ShelfTile
                  key={item.id}
                  item={item}
                  petName={pet.name}
                  width={tileWidth}
                  usable={canUseItem(item, pet, coins, now)}
                  busy={busy}
                  drag={drag}
                  onDetails={onDetails}
                  onGive={onGive}
                />
              ))}
            </View>
          </View>
        ))}
      </ScrollView>
      <View ref={area} pointerEvents="none" collapsable={false} style={StyleSheet.absoluteFill}>
        <DragGhost drag={drag} />
      </View>
    </View>
  );
}

function ShelfTile({
  item,
  petName,
  width,
  usable: block,
  busy,
  drag,
  onDetails,
  onGive,
}: {
  item: PetItem;
  petName: string;
  width: number;
  usable: ReturnType<typeof canUseItem>;
  busy: boolean;
  drag: ItemDrag;
  onDetails: (item: PetItem) => void;
  onGive: (item: PetItem) => void;
}) {
  const { colors } = useTheme();
  const canDrag = block.ok && !busy;
  const lifted = drag.item?.id === item.id;

  const pan = usePanGesture({
    enabled: canDrag,
    runOnJS: true,
    activateAfterLongPress: HOLD_MS,
    onActivate: (e) => drag.begin(item, e.absoluteX, e.absoluteY),
    onUpdate: (e) => drag.move(e.absoluteX, e.absoluteY),
    onDeactivate: (e) => (e.canceled ? drag.cancel() : drag.end(e.absoluteX, e.absoluteY)),
    onFinalize: (e) => {
      if (e.canceled) drag.cancel();
    },
  });

  const onAction = (e: AccessibilityActionEvent) => {
    if (e.nativeEvent.actionName === 'give' && canDrag) onGive(item);
  };

  return (
    <GestureDetector gesture={pan}>
      <View collapsable={false}>
        <Card
          style={[
            styles.tile,
            { width, backgroundColor: colors.surfaceAlt },
            lifted && styles.lifted,
          ]}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${item.label}. ${effectText(item)}. ${item.price} coins. Details`}
            accessibilityActions={
              canDrag
                ? [
                    {
                      name: 'give',
                      label: `Give ${item.label} to ${petName} for ${item.price} coins`,
                    },
                  ]
                : []
            }
            onAccessibilityAction={onAction}
            onPress={() => onDetails(item)}
            style={styles.tileMain}
          >
            <BundledImage
              source={petArt.items[item.id]}
              style={styles.image}
              contentFit="contain"
            />
            <Text variant="label" style={styles.center} numberOfLines={1}>
              {item.label}
            </Text>
            <View style={styles.price}>
              <BundledImage
                source={petArt.currency.coin}
                style={styles.coin}
                contentFit="contain"
              />
              <Text variant="caption" color="textSecondary">
                {item.price}
              </Text>
            </View>
            <Text
              variant="caption"
              color={block.ok ? 'textSecondary' : 'warning'}
              style={styles.center}
              numberOfLines={2}
            >
              {block.ok ? perk(item) : block.reason}
            </Text>
          </Pressable>
        </Card>
      </View>
    </GestureDetector>
  );
}

/** The item as it follows the finger. */
function DragGhost({ drag }: { drag: ItemDrag }) {
  const style = useAnimatedStyle(() => ({
    transform: [
      { translateX: drag.x.value - GHOST / 2 },
      { translateY: drag.y.value - GHOST * 1.1 },
      { scale: 1.15 },
    ],
  }));
  if (!drag.item) return null;
  return (
    <Animated.View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no"
      style={[styles.ghost, style]}
    >
      <BundledImage
        source={petArt.items[drag.item.id]}
        style={styles.ghostImage}
        contentFit="contain"
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm, zIndex: 10 },
  heading: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  hint: { flexShrink: 1, textAlign: 'right' },
  shelf: { gap: spacing.lg, paddingBottom: spacing.xs },
  group: { gap: spacing.sm },
  tiles: { flexDirection: 'row', gap: spacing.sm },
  tile: { padding: spacing.sm, gap: spacing.sm },
  lifted: { opacity: 0.35 },
  tileMain: { alignItems: 'center', gap: 2 },
  image: { width: 44, height: 44 },
  center: { textAlign: 'center' },
  price: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  coin: { width: 14, height: 14 },
  ghost: {
    position: 'absolute',
    left: 0,
    top: 0,
    zIndex: 50,
    elevation: 12,
    width: GHOST,
    height: GHOST,
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ghostImage: { width: GHOST, height: GHOST },
});
