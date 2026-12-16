import { useCallback, useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { useScreenScroll, type ViewHandle } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { spacing } from '@/theme';

export interface PaginationProps {
  /** Current page, starting at 1. */
  page: number;
  pageCount: number;
  onChange: (page: number) => void;
  /** What the pages hold, for screen readers: "workouts", "badges"... */
  noun?: string;
}

/** Previous / Next controls with the page number. Renders nothing for a single page. */
export function Pagination({ page, pageCount, onChange, noun = 'items' }: PaginationProps) {
  const scroll = useScreenScroll();
  const rowRef = useRef<ViewHandle>(null);
  // Where the controls are in the content, and, right after a page button was pressed,
  // where they were and how far the screen was scrolled.
  const lastY = useRef<number | null>(null);
  const hold = useRef<{ offset: number; y: number } | null>(null);

  // A new page can be taller or shorter, which moves the controls. Scroll by the same amount
  // so they stay where the user's thumb is, ready for the next tap.
  const onMeasured = useCallback(
    (y: number) => {
      const held = hold.current;
      if (held && y !== held.y) scroll.scrollTo(held.offset + (y - held.y));
      if (held) hold.current = null;
      lastY.current = y;
    },
    [scroll],
  );
  const measure = useCallback(() => scroll.measure(rowRef, onMeasured), [scroll, onMeasured]);
  // The list changing height is what moves the controls. (A layout event alone is not enough:
  // on the web it only fires when the controls change size, not when they move.)
  useEffect(() => scroll.onContentChange(measure), [scroll, measure]);

  if (pageCount <= 1) return null;

  const go = (next: number) => {
    if (lastY.current !== null) {
      hold.current = { offset: scroll.getOffset(), y: lastY.current };
      // If the controls did not move, there is nothing to correct later.
      setTimeout(() => {
        hold.current = null;
      }, 600);
    }
    onChange(next);
  };

  return (
    <View ref={rowRef} testID="pagination" onLayout={measure} style={styles.row}>
      <Button
        title="Previous"
        variant="secondary"
        accessibilityLabel={`Previous page of ${noun}`}
        disabled={page <= 1}
        onPress={() => go(page - 1)}
        style={styles.button}
      />
      <Text
        variant="label"
        color="textSecondary"
        accessibilityLiveRegion="polite"
        accessibilityLabel={`Page ${page} of ${pageCount}`}
      >
        {page} / {pageCount}
      </Text>
      <Button
        title="Next"
        variant="secondary"
        accessibilityLabel={`Next page of ${noun}`}
        disabled={page >= pageCount}
        onPress={() => go(page + 1)}
        style={styles.button}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  button: { flex: 1 },
});
