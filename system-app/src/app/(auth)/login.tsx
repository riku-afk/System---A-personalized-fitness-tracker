import { zodResolver } from '@hookform/resolvers/zod';
import { Link } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { View } from 'react-native';

import { LoginFrame } from '@/components/LoginFrame';
import { Button, Input, Screen, Text } from '@/components/ui';
import { signInWithGoogle, signInWithIdentifier } from '@/features/auth/api';
import { authErrorMessage } from '@/features/auth/errors';
import { loginSchema, type LoginValues } from '@/lib/schemas';
import { showError, showSuccess } from '@/lib/toast';
import { useGuestStore } from '@/store/guest';
import { spacing } from '@/theme';

export default function LoginScreen() {
  const [googleLoading, setGoogleLoading] = useState(false);
  const {
    control,
    handleSubmit,
    formState: { isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { identifier: '', password: '' },
  });

  const onSubmit = handleSubmit(async ({ identifier, password }) => {
    try {
      await signInWithIdentifier(identifier, password);
      showSuccess('Login successful');
    } catch (error) {
      showError('Login failed', authErrorMessage(error));
    }
  });

  const onGoogle = async () => {
    setGoogleLoading(true);
    try {
      if ((await signInWithGoogle()) === 'signed-in') showSuccess('Login successful');
    } catch (error) {
      showError('Google sign-in failed', authErrorMessage(error));
    } finally {
      setGoogleLoading(false);
    }
  };

  const busy = isSubmitting || googleLoading;

  return (
    <Screen centered backgroundImage={require('../../../assets/system/login-trailhead.webp')}>
      <LoginFrame>
        <View style={{ gap: spacing.xs }}>
          <Text variant="display" accessibilityRole="header">
            Log in
          </Text>
          <Text color="textSecondary">Continue your training with Pip.</Text>
        </View>

        <Controller
          control={control}
          name="identifier"
          render={({ field, fieldState }) => (
            <Input
              label="Username or email"
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              error={fieldState.error?.message}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="username"
              textContentType="username"
            />
          )}
        />
        <Controller
          control={control}
          name="password"
          render={({ field, fieldState }) => (
            <Input
              label="Password"
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              error={fieldState.error?.message}
              secureTextEntry
              autoCapitalize="none"
              autoComplete="current-password"
              textContentType="password"
              onSubmitEditing={() => void onSubmit()}
            />
          )}
        />

        <Link href="/forgot-password" accessibilityRole="link">
          <Text color="primary" variant="label">
            Forgot password?
          </Text>
        </Link>

        <Button
          title="Log in"
          onPress={() => void onSubmit()}
          loading={isSubmitting}
          disabled={busy}
        />
        <Button
          title="Continue with Google"
          variant="secondary"
          onPress={onGoogle}
          loading={googleLoading}
          disabled={busy}
        />
        <Button
          title="Continue as guest"
          variant="ghost"
          onPress={() => useGuestStore.getState().start()}
          disabled={busy}
        />
        <Text variant="caption" color="textSecondary" style={{ textAlign: 'center' }}>
          Guests train without an account. Everything stays on this phone until you connect Google
          or email.
        </Text>

        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: spacing.xs }}>
          <Text color="textSecondary">No account?</Text>
          <Link href="/register" accessibilityRole="link">
            <Text color="primary" variant="label">
              Create one
            </Text>
          </Link>
        </View>
      </LoginFrame>
    </Screen>
  );
}
