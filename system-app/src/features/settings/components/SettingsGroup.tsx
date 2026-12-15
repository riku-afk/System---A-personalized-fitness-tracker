import { Children, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Card, Text } from '@/components/ui';
import { compactTouchTarget, minTouchTarget, spacing, useTheme } from '@/theme';

/** A titled card of rows separated by hairlines: "Account", "Appearance"... */
export function SettingsGroup({ title, children }: { title: string; children: ReactNode }) {
  const { colors } = useTheme();
  const rows = Children.toArray(children);
  return (
    <View style={styles.group}>
      <Text variant="eyebrow" color="textSecondary" accessibilityRole="header">
        {title}
      </Text>
      <Card style={styles.card}>
        {rows.map((row, index) => (
          <View
            key={index}
            style={[
              styles.row,
              index < rows.length - 1 && { borderBottomColor: colors.border, borderBottomWidth: 1 },
            ]}
          >
            {row}
          </View>
        ))}
      </Card>
    </View>
  );
}

/** A tappable row with a title, optional detail and a chevron. */
export function SettingsLink({
  title,
  detail,
  onPress,
}: {
  title: string;
  detail?: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={detail}
      onPress={onPress}
      style={styles.link}
    >
      <View style={styles.linkText}>
        <Text variant="label">{title}</Text>
        {detail ? (
          <Text variant="caption" color="textSecondary" numberOfLines={1}>
            {detail}
          </Text>
        ) : null}
      </View>
      <Text color="textSecondary" accessibilityElementsHidden importantForAccessibility="no">
        ›
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  group: { gap: spacing.sm },
  card: { padding: 0, gap: 0, overflow: 'hidden' },
  row: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    minHeight: compactTouchTarget,
  },
  link: {
    minHeight: minTouchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginVertical: -spacing.xs,
  },
  linkText: { flex: 1, gap: 2 },
});
