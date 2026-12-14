import DateTimePicker, {
  DateTimePickerAndroid,
  type DateTimePickerEvent,
} from '@react-native-community/datetimepicker';
import { format, subYears } from 'date-fns';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/Text';
import { minTouchTarget, radius, spacing, useTheme } from '@/theme';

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
            borderColor: error ? colors.danger : colors.border,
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
