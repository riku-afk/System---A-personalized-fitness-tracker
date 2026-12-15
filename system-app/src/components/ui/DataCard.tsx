import { useId, type ReactNode } from 'react';
import {
  StyleSheet,
  View,
  useWindowDimensions,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { Card } from './Card';
import { Text } from './Text';
import { radius, spacing, useTheme } from '@/theme';

export function DataCard({
  children,
  style,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  const id = 'wash' + useId().replace(/[^a-zA-Z0-9_-]/g, '');
  return (
    <Card style={[styles.card, style]}>
      <View
        pointerEvents="none"
        style={StyleSheet.absoluteFill}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <Svg width="100%" height="100%" accessible={false}>
          <Defs>
            <LinearGradient id={id} x1="0%" y1="0%" x2="75%" y2="40%">
              <Stop offset="0" stopColor={colors.primary} stopOpacity={0.07} />
              <Stop offset="1" stopColor={colors.primary} stopOpacity={0} />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill={`url(#${id})`} />
        </Svg>
      </View>
      {children}
    </Card>
  );
}

export function MetricStrip({ items }: { items: { label: string; value: string }[] }) {
  const { colors } = useTheme();
  const { width, fontScale } = useWindowDimensions();
  const stacked = width / fontScale < 305;
  return (
    <DataCard style={[styles.strip, stacked && styles.stack]}>
      {items.map(({ label, value }, i) => (
        <View
          key={label}
          accessible
          accessibilityLabel={`${label}: ${value}`}
          style={[
            styles.cell,
            stacked && styles.stackedCell,
            i > 0 && {
              borderColor: colors.border,
              ...(stacked ? { borderTopWidth: 1 } : { borderLeftWidth: 1 }),
            },
          ]}
        >
          <Text variant="eyebrow" color="textSecondary" style={styles.label}>
            {label}
          </Text>
          <Text variant="heading" style={styles.value}>
            {value}
          </Text>
        </View>
      ))}
    </DataCard>
  );
}

export function Segments({ filled }: { filled: boolean[] }) {
  const { colors } = useTheme();
  if (!filled.length) return null;
  return (
    <View
      style={styles.segments}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {filled.map((done, i) => (
        <View
          key={i}
          style={[styles.segment, { backgroundColor: done ? colors.primary : colors.border }]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { overflow: 'hidden' },
  strip: {
    flexDirection: 'row',
    gap: 0,
    paddingHorizontal: spacing.xs,
    paddingVertical: spacing.md,
  },
  stack: { flexDirection: 'column' },
  cell: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xs,
  },
  stackedCell: {
    flex: 0,
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: spacing.xs,
  },
  label: { fontSize: 10, letterSpacing: 0, textAlign: 'center' },
  value: { fontVariant: ['tabular-nums'], textAlign: 'center' },
  segments: { flexDirection: 'row', gap: spacing.xs },
  segment: { flex: 1, height: 5, borderRadius: radius.pill },
});
