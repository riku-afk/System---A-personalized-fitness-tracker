import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { ScreenScrollContext, useScrollKeeper } from '@/components/ui/Screen';
import { useInfiniteList } from '@/lib/useInfiniteList';
import { radius, spacing, useTheme } from '@/theme';

export interface InfiniteBoxProps<T> {
  items: readonly T[];
  keyExtractor: (item: T) => string;
  /** `last` is true for the final row, once every item has been loaded (no divider under it). */
  renderItem: (item: T, info: { index: number; last: boolean }) => ReactNode;
  accessibilityLabel: string;
  /** Items revealed at first, and added each time the end of the box is reached. */
  batchSize?: number;
  /** The tallest the box gets (dp). A shorter list makes a shorter box. */
  maxHeight?: number;
  /** Start the next batch this close (dp) to the end of the box. */
  loadDistance?: number;
  /** `plain` drops the border and side padding, for a box that sits inside a card of its own. */
  variant?: 'bordered' | 'plain';
}

/**
 * A list in a box of fixed maximum height. The box scrolls on its own and loads the next
 * batch as it nears its end, so a long list never makes the screen around it long.
 */
export function InfiniteBox<T>({
  items,
  keyExtractor,
  renderItem,
  accessibilityLabel,
  batchSize = 8,
  maxHeight = 360,
  loadDistance = 120,
  variant = 'bordered',
}: InfiniteBoxProps<T>) {
  const { colors } = useTheme();
  const { ref, api, scrollProps } = useScrollKeeper();
  return (
    <ScreenScrollContext.Provider value={api}>
      <ScrollView
        ref={ref}
        nestedScrollEnabled
        style={[variant === 'bordered' && styles.box, { maxHeight, borderColor: colors.border }]}
        accessibilityLabel={accessibilityLabel}
        {...scrollProps}
      >
        <Rows
          items={items}
          keyExtractor={keyExtractor}
          renderItem={renderItem}
          batchSize={batchSize}
          loadDistance={loadDistance}
        />
      </ScrollView>
    </ScreenScrollContext.Provider>
  );
}

/** Inside the ScrollView, so the list reads that box's scroll position, not the screen's. */
function Rows<T>({
  items,
  keyExtractor,
  renderItem,
  batchSize,
  loadDistance,
}: Pick<InfiniteBoxProps<T>, 'items' | 'keyExtractor' | 'renderItem'> & {
  batchSize: number;
  loadDistance: number;
}) {
  const list = useInfiniteList(items, batchSize, loadDistance);
  return (
    <View>
      {list.visible.map((item, index) => (
        <View key={keyExtractor(item)}>
          {renderItem(item, { index, last: !list.hasMore && index === list.visible.length - 1 })}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderWidth: 1, borderRadius: radius.md, paddingHorizontal: spacing.md },
});
