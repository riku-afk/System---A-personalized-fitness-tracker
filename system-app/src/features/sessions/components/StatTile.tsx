import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { Text } from '@/components/ui';
import { radius, spacing, useTheme } from '@/theme';

/** A labelled number in a summary grid. */
export function StatTile({
  label,
  value,
  style,
  children,
}: {
  children?: ReactNode;
  label: string;
  value: string;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  return (
    <View
      accessible
      accessibilityLabel={`${label}: ${value}`}
      style={[styles.tile, { backgroundColor: colors.surface, borderColor: colors.border }, style]}
    >
      <Text variant="eyebrow" color="textSecondary">
        {label}
      </Text>
      <Text variant="title" style={styles.value}>
        {value}
      </Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  tile: {
    flexGrow: 1,
    flexBasis: '45%',
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    gap: 2,
  },
  value: { fontSize: 23, lineHeight: 28, fontWeight: '800' },
});
