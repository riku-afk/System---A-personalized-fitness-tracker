import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui';
import type { WeekPlan } from '@/features/plan/anatomy';
import { DAY_KEYS, DAY_LABELS, type DayKey } from '@/lib/dates';
import { radius, spacing, useTheme } from '@/theme';
import { PressableScale } from '@/components/ui/PressableScale';

export interface WeekStripProps {
  plan: WeekPlan;
  selected: DayKey;
  today: DayKey;
  onSelect: (day: DayKey) => void;
  /** Dates (1-31) shown under each weekday, Monday first. Left out, only the weekday shows. */
  dates?: readonly number[];
}

function describeDay(day: WeekPlan[DayKey]): string {
  if (!day) return 'nothing planned';
  if (day.restDay) return 'rest day';
  return day.title;
}

/** The date of each day of the week `now` falls in, Monday first. */
export function weekDates(now: Date): number[] {
  const monday = new Date(now);
  monday.setDate(now.getDate() - ((now.getDay() + 6) % 7));
  return DAY_KEYS.map((_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    return d.getDate();
  });
}

/** Mon-Sun selector. A dot marks planned training days, a ring marks rest days. */
export function WeekStrip({ plan, selected, today, onSelect, dates }: WeekStripProps) {
  const { colors } = useTheme();

  return (
    <View accessibilityRole="tablist" style={styles.row}>
      {DAY_KEYS.map((key, i) => {
        const day = plan[key];
        const isSelected = key === selected;
        const isToday = key === today;
        const ink = isSelected ? colors.onPrimary : colors.text;
        const muted = isSelected ? colors.onPrimary : colors.textSecondary;
        return (
          <PressableScale
            key={key}
            accessibilityRole="tab"
            accessibilityLabel={`${DAY_LABELS[key].long}${isToday ? ', today' : ''}, ${describeDay(day)}`}
            accessibilityState={{ selected: isSelected }}
            onPress={() => onSelect(key)}
            style={[
              styles.pill,
              {
                backgroundColor: isSelected ? colors.primary : colors.surface,
                // Today keeps a ring even when another day is selected.
                borderColor: isSelected || isToday ? colors.primary : colors.border,
              },
            ]}
          >
            <Text variant="caption" style={{ color: muted, fontWeight: '600' }}>
              {DAY_LABELS[key].short}
            </Text>
            {dates ? (
              <Text style={{ color: ink, fontWeight: '800', fontSize: 18, lineHeight: 22 }}>
                {dates[i]}
              </Text>
            ) : null}
            <View
              style={[
                styles.dot,
                day && !day.restDay
                  ? {
                      backgroundColor: isSelected ? colors.onPrimary : colors.primary,
                      borderColor: 'transparent',
                    }
                  : day?.restDay
                    ? { borderColor: muted }
                    : { borderColor: 'transparent' },
              ]}
            />
          </PressableScale>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.xs + 2 },
  pill: {
    flex: 1,
    minHeight: 68,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  dot: { width: 6, height: 6, borderRadius: 3, borderWidth: 1.5, marginTop: 2 },
});
