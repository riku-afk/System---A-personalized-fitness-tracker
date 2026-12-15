import type { RefObject } from 'react';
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
  /** The list's container. After a page change the screen scrolls back to its top. */
  scrollTo?: RefObject<ViewHandle | null>;
}

/** Previous / Next controls with the page number. Renders nothing for a single page. */
export function Pagination({
  page,
  pageCount,
  onChange,
  noun = 'items',
  scrollTo,
}: PaginationProps) {
  const scrollToAnchor = useScreenScroll();
  if (pageCount <= 1) return null;

  const go = (next: number) => {
    onChange(next);
    if (scrollTo) scrollToAnchor(scrollTo);
  };

  return (
    <View style={styles.row}>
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
