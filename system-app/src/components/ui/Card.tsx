import { StyleSheet, View, type ViewProps } from 'react-native';

import { featurePanel, radius, spacing, useTheme } from '@/theme';

export interface CardProps extends ViewProps {
  /** The lime panel used for Today and level. Text inside uses `featurePanel` colors. */
  feature?: boolean;
}

export function Card({ style, feature = false, ...rest }: CardProps) {
  const { colors } = useTheme();
  return (
    <View
      style={[
        styles.card,
        feature
          ? {
              backgroundColor: featurePanel.background,
              borderColor: featurePanel.background,
              borderRadius: radius.feature,
            }
          : { backgroundColor: colors.surface, borderColor: colors.border },
        style,
      ]}
      {...rest}
    />
  );
}

const styles = StyleSheet.create({
  card: {
    padding: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    gap: spacing.sm,
  },
});
