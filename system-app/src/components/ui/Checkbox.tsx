import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/Text';
import { minTouchTarget, radius, spacing, useTheme } from '@/theme';
import { PressableScale } from '@/components/ui/PressableScale';

export interface CheckboxProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** Spoken label for screen readers. */
  accessibilityLabel: string;
  /** Visible label. May contain links. */
  children: ReactNode;
  error?: string;
}

export function Checkbox({
  checked,
  onChange,
  accessibilityLabel,
  children,
  error,
}: CheckboxProps) {
  const { colors } = useTheme();

  return (
    <View style={styles.wrapper}>
      <View style={styles.row}>
        <PressableScale
          accessibilityRole="checkbox"
          accessibilityLabel={accessibilityLabel}
          accessibilityState={{ checked }}
          onPress={() => onChange(!checked)}
          hitSlop={(minTouchTarget - BOX) / 2}
          style={[
            styles.box,
            {
              backgroundColor: checked ? colors.primary : colors.surface,
              borderColor: error ? colors.danger : checked ? colors.primary : colors.borderStrong,
            },
          ]}
        >
          {checked ? (
            <Text variant="label" style={{ color: colors.onPrimary }}>
              ✓
            </Text>
          ) : null}
        </PressableScale>
        <View style={styles.label}>{children}</View>
      </View>
      {error ? (
        <Text variant="caption" color="danger" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const BOX = 24;

const styles = StyleSheet.create({
  wrapper: { gap: spacing.xs },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  box: {
    width: BOX,
    height: BOX,
    borderWidth: 2,
    borderRadius: radius.sm / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: { flex: 1 },
});
