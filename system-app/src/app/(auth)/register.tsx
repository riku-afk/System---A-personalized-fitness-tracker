import { zodResolver } from '@hookform/resolvers/zod';
import { Link } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm, type Control } from 'react-hook-form';
import { View } from 'react-native';

import { AuthHero } from '@/components/AuthHero';
import { Button, Input, Screen, Text } from '@/components/ui';
import { DEFAULT_AVATAR } from '@/features/avatars/avatars';
import { AvatarPicker } from '@/features/avatars/components/AvatarPicker';
import { registerWithEmail } from '@/features/auth/api';
import {
  BirthdayField,
  ConsentField,
  SexField,
  UsernameField,
} from '@/features/auth/components/ProfileFields';
import { AppAuthError, authErrorMessage } from '@/features/auth/errors';
import { registerSchema, type ProfileSetupValues, type RegisterValues } from '@/lib/schemas';
import { showError, showSuccess } from '@/lib/toast';
import { useAuthStore } from '@/store/auth';
import { useAvatarStore } from '@/store/avatar';
import { useOnboardingStore } from '@/store/onboarding';
import { spacing } from '@/theme';

export default function RegisterScreen() {
  const [avatar, setAvatar] = useState(() => useAvatarStore.getState().pending ?? DEFAULT_AVATAR);
  const {
    control,
    handleSubmit,
    setError,
    formState: { isSubmitting },
  } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      email: '',
      username: '',
      password: '',
      confirmPassword: '',
      acceptedTerms: false,
    },
  });

  // RegisterValues extends ProfileSetupValues, so the shared fields can use this control.
  const profileControl = control as unknown as Control<ProfileSetupValues>;

  const onSubmit = handleSubmit(async (values) => {
    // Keeps the auth gate on this screen between creating the account and writing the profile.
    useAuthStore.getState().setRegistering(true);
    // Kept on this device and handed to the account once it is signed in.
    useAvatarStore.getState().setPending(avatar);
    // The walkthrough opens as soon as the profile exists.
    useOnboardingStore.getState().begin();
    try {
      await registerWithEmail(values);
      showSuccess('Account created', 'Welcome to System.');
    } catch (error) {
      useOnboardingStore.getState().cancel();
      if (error instanceof AppAuthError && error.code === 'username-taken') {
        setError('username', { message: authErrorMessage(error) });
      } else {
        showError('Registration failed', authErrorMessage(error));
      }
    } finally {
      useAuthStore.getState().setRegistering(false);
    }
  });

  return (
    <Screen>
      <AuthHero compact />
      <View style={{ gap: spacing.xs }}>
        <Text variant="title" accessibilityRole="header">
          Create your account
        </Text>
        <Text color="textSecondary">Your age is calculated from your birthday.</Text>
      </View>

      <AvatarPicker value={avatar} onChange={setAvatar} />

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
          />
        )}
      />
      <UsernameField control={profileControl} />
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
            label="Confirm password"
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
      <SexField control={profileControl} />
      <BirthdayField control={profileControl} />
      <ConsentField control={profileControl} />

      <Button title="Create account" onPress={() => void onSubmit()} loading={isSubmitting} />

      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: spacing.xs }}>
        <Text color="textSecondary">Already have an account?</Text>
        <Link href="/login" accessibilityRole="link" replace>
          <Text color="primary" variant="label">
            Log in
          </Text>
        </Link>
      </View>
    </Screen>
  );
}
