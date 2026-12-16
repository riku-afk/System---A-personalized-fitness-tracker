import DateTimePicker, {
  DateTimePickerAndroid,
  type DateTimePickerEvent,
} from '@react-native-community/datetimepicker';
import { format, isValid, parse, subYears } from 'date-fns';
import { createElement, useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/Text';
import { minTouchTarget, radius, spacing, typography, useTheme } from '@/theme';

export interface DateFieldProps {
  label: string;
  value: Date | undefined;
  onChange: (value: Date) => void;
  error?: string;
  /** Latest selectable date (default: today). */
  maximumDate?: Date;
  /** Where the picker opens when nothing is selected. */
  initialDate?: Date;
}

export function DateField({
  label,
  value,
  onChange,
  error,
  maximumDate = new Date(),
  initialDate = subYears(new Date(), 18),
}: DateFieldProps) {
  const { colors, scheme } = useTheme();
  const [showIos, setShowIos] = useState(false);

  const handleChange = (event: DateTimePickerEvent, date?: Date) => {
    if (event.type === 'set' && date) onChange(date);
  };

  const open = () => {
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: value ?? initialDate,
        mode: 'date',
        maximumDate,
        onChange: handleChange,
      });
    } else {
      setShowIos((shown) => !shown);
    }
  };

  if (Platform.OS === 'web') {
    // The native picker has no web implementation: use the browser's own date picker.
    const onWebChange = (event: { target: { value: string } }) => {
      const parsed = parse(event.target.value, 'yyyy-MM-dd', new Date());
      if (event.target.value && isValid(parsed)) onChange(parsed);
    };
    return (
      <View style={styles.wrapper}>
        <Text variant="label" color="textSecondary">
          {label}
        </Text>
        {createElement('input', {
          type: 'date',
          'aria-label': label,
          'aria-invalid': error ? true : undefined,
          value: value ? format(value, 'yyyy-MM-dd') : '',
          min: '1900-01-01',
          max: format(maximumDate, 'yyyy-MM-dd'),
          onChange: onWebChange,
          style: {
            minHeight: minTouchTarget,
            boxSizing: 'border-box',
            width: '100%',
            padding: `0 ${spacing.md}px`,
            borderWidth: 1,
            borderStyle: 'solid',
            borderColor: error ? colors.danger : colors.borderStrong,
            borderRadius: radius.md,
            backgroundColor: colors.surface,
            color: colors.text,
            fontFamily: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
            fontSize: typography.body.fontSize,
            // Draws the browser's calendar icon and popup in the app's light or dark theme.
            colorScheme: scheme,
          },
        })}
        {error ? (
          <Text variant="caption" color="danger" accessibilityLiveRegion="polite">
            {error}
          </Text>
        ) : null}
      </View>
    );
  }

  const text = value ? format(value, 'MMMM d, yyyy') : 'Select date';

  return (
    <View style={styles.wrapper}>
      <Text variant="label" color="textSecondary">
        {label}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${value ? text : 'not set'}`}
        accessibilityHint="Opens the date picker"
        onPress={open}
        style={[
          styles.field,
          {
            backgroundColor: colors.surface,
            borderColor: error ? colors.danger : colors.borderStrong,
          },
        ]}
      >
        <Text color={value ? 'text' : 'textSecondary'}>{text}</Text>
      </Pressable>
      {Platform.OS === 'ios' && showIos ? (
        <DateTimePicker
          value={value ?? initialDate}
          mode="date"
          display="spinner"
          maximumDate={maximumDate}
          themeVariant={scheme}
          onChange={handleChange}
        />
      ) : null}
      {error ? (
        <Text variant="caption" color="danger" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: spacing.xs },
  field: {
    minHeight: minTouchTarget,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderRadius: radius.md,
    justifyContent: 'center',
  },
});
