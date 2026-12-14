import { Link } from 'expo-router';
import { Controller, type Control } from 'react-hook-form';

import { Checkbox, DateField, Input, SegmentedControl, Text } from '@/components/ui';
import { USERNAME_MAX, type ProfileSetupValues } from '@/lib/schemas';

/**
 * Fields shared by registration and profile setup. Both forms' values extend
 * `ProfileSetupValues`, so they pass their own `control` in.
 */
interface FieldProps {
  control: Control<ProfileSetupValues>;
}

export function UsernameField({ control }: FieldProps) {
  return (
    <Controller
      control={control}
      name="username"
      render={({ field, fieldState }) => (
        <Input
          label="Username"
          value={field.value}
          onChangeText={(text) => field.onChange(text.toLowerCase())}
          onBlur={field.onBlur}
          error={fieldState.error?.message}
          autoCapitalize="none"
          autoCorrect={false}
          maxLength={USERNAME_MAX}
          textContentType="username"
          autoComplete="username-new"
          placeholder="3-20 letters, numbers or _"
        />
      )}
    />
  );
}

export function SexField({ control }: FieldProps) {
  return (
    <Controller
      control={control}
      name="sex"
      render={({ field, fieldState }) => (
        <SegmentedControl
          label="Sex"
          options={[
            { value: 'male', label: 'Male' },
            { value: 'female', label: 'Female' },
          ]}
          value={field.value}
          onChange={field.onChange}
          error={fieldState.error?.message}
        />
      )}
    />
  );
}

export function BirthdayField({ control }: FieldProps) {
  return (
    <Controller
      control={control}
      name="birthday"
      render={({ field, fieldState }) => (
        <DateField
          label="Birthday"
          value={field.value}
          onChange={field.onChange}
          error={fieldState.error?.message}
        />
      )}
    />
  );
}

export function ConsentField({ control }: FieldProps) {
  return (
    <Controller
      control={control}
      name="acceptedTerms"
      render={({ field, fieldState }) => (
        <Checkbox
          checked={field.value}
          onChange={field.onChange}
          accessibilityLabel="I accept the Privacy Policy"
          error={fieldState.error?.message}
        >
          <Text>
            I have read and accept the{' '}
            <Link href="/privacy" style={{ textDecorationLine: 'underline' }}>
              Privacy Policy
            </Link>
            , and consent to my data being processed as described there.
          </Text>
        </Checkbox>
      )}
    />
  );
}
