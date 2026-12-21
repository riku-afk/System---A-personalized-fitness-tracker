import { getDaysInMonth } from 'date-fns';
import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import {
  ScrollView,
  StyleSheet,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';

import { Text } from '@/components/ui/Text';
import { radius, spacing, useTheme } from '@/theme';
import { PressableScale } from '@/components/ui/PressableScale';

const ITEM_HEIGHT = 44;
const VISIBLE_ROWS = 5;
const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
/** How long after the last scroll event a wheel counts as stopped. */
const SETTLE_MS = 120;

/** Keeps the day inside the month (31 -> 28 when February is picked) and the date before `max`. */
export function clampDate(year: number, month: number, day: number, max: Date, min: Date): Date {
  const lastDay = getDaysInMonth(new Date(year, month, 1));
  let date = new Date(year, month, Math.min(day, lastDay));
  if (date.getTime() > max.getTime())
    date = new Date(max.getFullYear(), max.getMonth(), max.getDate());
  if (date.getTime() < min.getTime())
    date = new Date(min.getFullYear(), min.getMonth(), min.getDate());
  return date;
}

interface WheelProps {
  label: string;
  items: readonly string[];
  index: number;
  onIndexChange: (index: number) => void;
  flex?: number;
}

/** One scrolling column that snaps its middle row into the highlighted band. */
function Wheel({ label, items, index, onIndexChange, flex = 1 }: WheelProps) {
  const { colors } = useTheme();
  const ref = useRef<ComponentRef<typeof ScrollView>>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const settled = useRef(index);

  // Follows the selection when it changes from outside (the day clamping after a month change).
  useEffect(() => {
    settled.current = index;
    ref.current?.scrollTo({ y: index * ITEM_HEIGHT, animated: false });
  }, [index, items.length]);

  useEffect(() => () => clearTimeout(timer.current), []);

  const settle = useCallback(
    (y: number) => {
      const next = Math.min(items.length - 1, Math.max(0, Math.round(y / ITEM_HEIGHT)));
      ref.current?.scrollTo({ y: next * ITEM_HEIGHT, animated: true });
      if (next !== settled.current) {
        settled.current = next;
        onIndexChange(next);
      }
    },
    [items.length, onIndexChange],
  );

  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const y = event.nativeEvent.contentOffset.y;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => settle(y), SETTLE_MS);
  };

  return (
    <View style={[styles.wheel, { flex }]} accessibilityLabel={label}>
      <ScrollView
        ref={ref}
        showsVerticalScrollIndicator={false}
        snapToInterval={ITEM_HEIGHT}
        decelerationRate="fast"
        scrollEventThrottle={16}
        onScroll={onScroll}
        contentContainerStyle={{ paddingVertical: ITEM_HEIGHT * Math.floor(VISIBLE_ROWS / 2) }}
      >
        {items.map((item, i) => (
          <PressableScale
            key={item}
            accessibilityRole="button"
            accessibilityLabel={`${label} ${item}`}
            accessibilityState={{ selected: i === index }}
            onPress={() => {
              ref.current?.scrollTo({ y: i * ITEM_HEIGHT, animated: true });
              settled.current = i;
              onIndexChange(i);
            }}
            style={styles.item}
          >
            <Text
              variant="body"
              color={i === index ? 'text' : 'textSecondary'}
              style={i === index ? styles.selectedText : undefined}
            >
              {item}
            </Text>
          </PressableScale>
        ))}
      </ScrollView>
      <View
        pointerEvents="none"
        style={[
          styles.band,
          { borderColor: colors.borderStrong, backgroundColor: `${colors.primary}1F` },
        ]}
      />
    </View>
  );
}

export interface WheelDatePickerProps {
  value: Date;
  onChange: (value: Date) => void;
  maximumDate: Date;
  minimumDate?: Date;
}

/**
 * A month / day / year picker with scrolling wheels, like the phone's own date picker.
 * Used on the web, where the native picker does not exist.
 */
export function WheelDatePicker({
  value,
  onChange,
  maximumDate,
  minimumDate = new Date(1900, 0, 1),
}: WheelDatePickerProps) {
  const [year, setYear] = useState(value.getFullYear());
  const [month, setMonth] = useState(value.getMonth());
  const [day, setDay] = useState(value.getDate());

  const firstYear = minimumDate.getFullYear();
  const years = Array.from({ length: maximumDate.getFullYear() - firstYear + 1 }, (_, i) =>
    String(firstYear + i),
  );
  const dayCount = getDaysInMonth(new Date(year, month, 1));
  const days = Array.from({ length: dayCount }, (_, i) => String(i + 1));

  /** Applies a change to one column, keeping the whole date valid, and reports it. */
  const update = (next: { year?: number; month?: number; day?: number }) => {
    const date = clampDate(
      next.year ?? year,
      next.month ?? month,
      next.day ?? day,
      maximumDate,
      minimumDate,
    );
    setYear(date.getFullYear());
    setMonth(date.getMonth());
    setDay(date.getDate());
    onChange(date);
  };

  return (
    <View style={styles.row} accessibilityRole="adjustable" accessibilityLabel="Date picker">
      <Wheel
        label="Month"
        flex={1.6}
        items={MONTHS}
        index={month}
        onIndexChange={(i) => update({ month: i })}
      />
      <Wheel
        label="Day"
        items={days}
        index={day - 1}
        onIndexChange={(i) => update({ day: i + 1 })}
      />
      <Wheel
        label="Year"
        flex={1.2}
        items={years}
        index={year - firstYear}
        onIndexChange={(i) => update({ year: firstYear + i })}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.sm },
  wheel: { height: ITEM_HEIGHT * VISIBLE_ROWS, overflow: 'hidden' },
  item: { height: ITEM_HEIGHT, alignItems: 'center', justifyContent: 'center' },
  selectedText: { fontWeight: '700' },
  // The highlighted row in the middle.
  band: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: ITEM_HEIGHT * Math.floor(VISIBLE_ROWS / 2),
    height: ITEM_HEIGHT,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderRadius: radius.md,
  },
});
