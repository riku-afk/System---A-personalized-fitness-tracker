import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'expo-router';
import { Controller, useForm } from 'react-hook-form';
import { View } from 'react-native';

import { AuthHero } from '@/components/AuthHero';
import { Button, Input, Screen, Text } from '@/components/ui';
import { sendPasswordReset } from '@/features/auth/api';
import { authErrorMessage } from '@/features/auth/errors';
import { forgotPasswordSchema, type ForgotPasswordValues } from '@/lib/schemas';
import { showError, showSuccess } from '@/lib/toast';
import { spacing } from '@/theme';

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const {
    control,
    handleSubmit,
    formState: { isSubmitting },
  } = useForm<ForgotPasswordValues>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: '' },
  });

  const onSubmit = handleSubmit(async ({ email }) => {
    try {
      await sendPasswordReset(email);
      // Same message whether or not the account exists, so emails cannot be probed.
      showSuccess('Check your email', 'If an account exists, a reset link is on its way.');
      router.back();
    } catch (error) {
      showError('Could not send reset email', authErrorMessage(error));
    }
  });

  return (
    <Screen>
      <AuthHero compact />
      <View style={{ gap: spacing.xs }}>
        <Text variant="title" accessibilityRole="header">
          Reset your password
        </Text>
        <Text color="textSecondary">Enter your email and we will send you a reset link.</Text>
      </View>
      <Controller
        control={control}
        name="email"
        render={({ field, fieldState }) => (
          <Input
            label="Email"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={fieldState.error?.message}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            textContentType="emailAddress"
            onSubmitEditing={() => void onSubmit()}
          />
        )}
      />
      <Button title="Send reset link" onPress={() => void onSubmit()} loading={isSubmitting} />
      <Button title="Back to log in" variant="ghost" onPress={() => router.back()} />
    </Screen>
  );
}
