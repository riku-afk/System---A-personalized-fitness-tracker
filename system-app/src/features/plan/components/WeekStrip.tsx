import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui';
import type { WeekPlan } from '@/features/plan/anatomy';
import { DAY_KEYS, DAY_LABELS, type DayKey } from '@/lib/dates';
import { minTouchTarget, radius, spacing, useTheme } from '@/theme';

export interface WeekStripProps {
  plan: WeekPlan;
  selected: DayKey;
  today: DayKey;
  onSelect: (day: DayKey) => void;
}

function describeDay(day: WeekPlan[DayKey]): string {
  if (!day) return 'nothing planned';
  if (day.restDay) return 'rest day';
  return day.title;
}

/** Mon-Sun selector. A dot marks planned training days, a ring marks rest days. */
export function WeekStrip({ plan, selected, today, onSelect }: WeekStripProps) {
  const { colors } = useTheme();

  return (
    <View
      accessibilityRole="tablist"
      style={[styles.row, { backgroundColor: colors.surface, borderColor: colors.border }]}
    >
      {DAY_KEYS.map((key) => {
        const day = plan[key];
        const isSelected = key === selected;
        return (
          <Pressable
            key={key}
            accessibilityRole="tab"
            accessibilityLabel={`${DAY_LABELS[key].long}${key === today ? ', today' : ''}, ${describeDay(day)}`}
            accessibilityState={{ selected: isSelected }}
            onPress={() => onSelect(key)}
            style={[
              styles.pill,
              {
                backgroundColor: isSelected ? colors.primary : 'transparent',
                // Today keeps a ring even when another day is selected.
                borderColor: isSelected || key === today ? colors.primary : 'transparent',
              },
            ]}
          >
            <Text
              variant="caption"
              style={{ color: isSelected ? colors.onPrimary : colors.text, fontWeight: '700' }}
            >
              {DAY_LABELS[key].short}
            </Text>
            <View
              style={[
                styles.dot,
                day && !day.restDay
                  ? {
                      backgroundColor: isSelected ? colors.onPrimary : colors.musclePrimary,
                      borderColor: 'transparent',
                    }
                  : day?.restDay
                    ? { borderColor: isSelected ? colors.onPrimary : colors.textSecondary }
                    : { borderColor: 'transparent' },
              ]}
            />
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: spacing.xs,
    padding: spacing.xs,
    borderWidth: 1,
    borderRadius: radius.md,
  },
  pill: {
    flex: 1,
    minHeight: minTouchTarget,
    borderRadius: radius.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
  },
  dot: { width: 8, height: 8, borderRadius: 4, borderWidth: 1.5 },
});
