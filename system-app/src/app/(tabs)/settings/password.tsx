import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';

import { Button, Input, Screen, Text } from '@/components/ui';
import { changePassword, getCurrentUser, hasPasswordLogin } from '@/features/auth/api';
import { AppAuthError, authErrorMessage } from '@/features/auth/errors';
import { changePasswordSchema, type ChangePasswordValues } from '@/lib/schemas';
import { SETTINGS_HREF } from '@/lib/routes';
import { useGoBack } from '@/lib/useGoBack';
import { showError, showSuccess } from '@/lib/toast';

export default function ChangePasswordScreen() {
  if (!hasPasswordLogin(getCurrentUser())) {
    return (
      <Screen>
        <Text variant="title">No password to change</Text>
        <Text color="textSecondary">
          This account signs in with Google, so there is no password to change here.
        </Text>
      </Screen>
    );
  }
  return <PasswordForm />;
}

function PasswordForm() {
  const goBack = useGoBack(SETTINGS_HREF);
  const {
    control,
    handleSubmit,
    setError,
    formState: { isSubmitting },
  } = useForm<ChangePasswordValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
  });

  const onSubmit = handleSubmit(async ({ currentPassword, newPassword }) => {
    try {
      await changePassword(currentPassword, newPassword);
      showSuccess('Password changed', 'Use your new password next time you log in.');
      goBack();
    } catch (error) {
      if (error instanceof AppAuthError && error.code === 'wrong-password') {
        setError('currentPassword', { message: authErrorMessage(error) });
      } else {
        showError('Could not change password', authErrorMessage(error));
      }
    }
  });

  return (
    <Screen>
      <Controller
        control={control}
        name="currentPassword"
        render={({ field, fieldState }) => (
          <Input
            label="Current password"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={fieldState.error?.message}
            secureTextEntry
            autoCapitalize="none"
            autoComplete="current-password"
            textContentType="password"
          />
        )}
      />
      <Controller
        control={control}
        name="newPassword"
        render={({ field, fieldState }) => (
          <Input
            label="New password"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={fieldState.error?.message}
            secureTextEntry
            autoCapitalize="none"
            autoComplete="new-password"
            textContentType="newPassword"
            placeholder="8+ characters, a letter and a number"
          />
        )}
      />
      <Controller
        control={control}
        name="confirmPassword"
        render={({ field, fieldState }) => (
          <Input
            label="Confirm new password"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={fieldState.error?.message}
            secureTextEntry
            autoCapitalize="none"
            autoComplete="new-password"
            textContentType="newPassword"
          />
        )}
      />
      <Button title="Change password" onPress={() => void onSubmit()} loading={isSubmitting} />
    </Screen>
  );
}
