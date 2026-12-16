import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { View } from 'react-native';

import { AuthHero } from '@/components/AuthHero';
import { Button, Screen, Text } from '@/components/ui';
import { DEFAULT_AVATAR } from '@/features/avatars/avatars';
import { AvatarPicker } from '@/features/avatars/components/AvatarPicker';
import { createProfile, getCurrentUser, signOutUser } from '@/features/auth/api';
import { createGuestProfile } from '@/features/guest/localApi';
import { isGuestUid } from '@/features/guest/guestUser';
import {
  BirthdayField,
  ConsentField,
  SexField,
  UsernameField,
} from '@/features/auth/components/ProfileFields';
import { AppAuthError, authErrorMessage } from '@/features/auth/errors';
import { profileSetupSchema, type ProfileSetupValues } from '@/lib/schemas';
import { showError, showSuccess } from '@/lib/toast';
import { useAuthStore } from '@/store/auth';
import { useAvatarStore } from '@/store/avatar';
import { useGuestStore } from '@/store/guest';
import { useOnboardingStore } from '@/store/onboarding';
import { spacing } from '@/theme';

/** Shown after the first Google sign-in, or when a profile was never finished. */
export default function ProfileSetupScreen() {
  const email = useAuthStore((s) => s.user?.email);
  const guest = useAuthStore((s) => isGuestUid(s.user?.uid));
  const [avatar, setAvatar] = useState(() => useAvatarStore.getState().pending ?? DEFAULT_AVATAR);
  const {
    control,
    handleSubmit,
    setError,
    formState: { isSubmitting },
  } = useForm<ProfileSetupValues>({
    resolver: zodResolver(profileSetupSchema),
    defaultValues: { username: '', acceptedTerms: false },
  });

  const onSubmit = handleSubmit(async ({ username, sex, birthday }) => {
    if (guest) {
      // Nothing leaves the phone: the profile, and the picture, are stored right here.
      useAvatarStore.getState().setPending(avatar);
      useOnboardingStore.getState().begin();
      try {
        createGuestProfile({ username, sex, birthday });
        showSuccess('Profile saved', 'Welcome to System.');
      } catch (error) {
        useOnboardingStore.getState().cancel();
        showError('Could not save profile', authErrorMessage(error));
      }
      return;
    }
    const user = getCurrentUser();
    if (!user) return;
    // Kept on this device and handed to the account once the profile is saved.
    useAvatarStore.getState().setPending(avatar);
    useOnboardingStore.getState().begin();
    try {
      await createProfile(user, { username, sex, birthday });
      showSuccess('Profile saved', 'Welcome to System.');
    } catch (error) {
      useOnboardingStore.getState().cancel();
      if (error instanceof AppAuthError && error.code === 'username-taken') {
        setError('username', { message: authErrorMessage(error) });
      } else {
        showError('Could not save profile', authErrorMessage(error));
      }
    }
  });

  return (
    <Screen>
      <AuthHero compact />
      <View style={{ gap: spacing.xs }}>
        <Text variant="title" accessibilityRole="header">
          Finish your profile
        </Text>
        <Text color="textSecondary">
          {guest
            ? 'You are a guest: your profile and progress stay on this phone. '
            : email
              ? `Signed in as ${email}. `
              : ''}
          Pick a username and tell us a bit about you.
        </Text>
      </View>

      <AvatarPicker value={avatar} onChange={setAvatar} />
      <UsernameField control={control} />
      <SexField control={control} />
      <BirthdayField control={control} />
      <ConsentField control={control} />

      <Button title="Save and continue" onPress={() => void onSubmit()} loading={isSubmitting} />
      <Button
        title={guest ? 'Back to log in' : 'Use a different account'}
        variant="ghost"
        onPress={() => (guest ? useGuestStore.getState().leave() : void signOutUser())}
        disabled={isSubmitting}
      />
    </Screen>
  );
}
