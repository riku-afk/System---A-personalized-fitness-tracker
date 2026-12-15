import DateTimePicker, {
  DateTimePickerAndroid,
  type DateTimePickerEvent,
} from '@react-native-community/datetimepicker';
import { format, isValid, parse, subYears } from 'date-fns';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';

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
  const [webText, setWebText] = useState(value ? format(value, 'yyyy-MM-dd') : '');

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
    // The native picker has no web implementation, so type the date instead.
    const onWebText = (typed: string) => {
      setWebText(typed);
      const parsed = parse(typed, 'yyyy-MM-dd', new Date());
      if (/^\d{4}-\d{2}-\d{2}$/.test(typed) && isValid(parsed)) onChange(parsed);
    };
    return (
      <View style={styles.wrapper}>
        <Text variant="label" color="textSecondary">
          {label}
        </Text>
        <TextInput
          accessibilityLabel={label}
          value={webText}
          onChangeText={onWebText}
          placeholder="YYYY-MM-DD"
          placeholderTextColor={colors.textSecondary}
          keyboardType="numbers-and-punctuation"
          maxLength={10}
          style={[
            styles.field,
            typography.body,
            {
              color: colors.text,
              backgroundColor: colors.surface,
              borderColor: error ? colors.danger : colors.borderStrong,
            },
          ]}
        />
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
