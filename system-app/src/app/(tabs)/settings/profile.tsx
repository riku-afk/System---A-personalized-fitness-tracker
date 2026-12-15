import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'expo-router';
import { useForm, type Control } from 'react-hook-form';

import { Button, LoadingCard, Screen, Text } from '@/components/ui';
import { BirthdayField, SexField, UsernameField } from '@/features/auth/components/ProfileFields';
import { AppAuthError, authErrorMessage } from '@/features/auth/errors';
import { updateProfile } from '@/features/settings/api';
import { profileEditSchema, type ProfileEditValues, type ProfileSetupValues } from '@/lib/schemas';
import { showError, showSuccess } from '@/lib/toast';
import { useAuthStore } from '@/store/auth';

export default function EditProfileScreen() {
  const profile = useAuthStore((s) => s.profile);
  if (!profile) {
    return (
      <Screen>
        <LoadingCard label="Loading your profile" lines={4} />
      </Screen>
    );
  }
  return <ProfileForm />;
}

function ProfileForm() {
  const router = useRouter();
  const profile = useAuthStore((s) => s.profile);
  const {
    control,
    handleSubmit,
    setError,
    formState: { isSubmitting },
  } = useForm<ProfileEditValues>({
    resolver: zodResolver(profileEditSchema),
    // Mounted only once the profile exists, so the form starts from the saved values.
    defaultValues: {
      username: profile?.username ?? '',
      sex: profile?.sex,
      birthday: profile?.birthday,
    },
  });

  // The shared fields are typed for the setup form, which is this form plus the consent.
  const fieldControl = control as unknown as Control<ProfileSetupValues>;

  const onSubmit = handleSubmit(async (values) => {
    if (!profile) return;
    try {
      const renamed = await updateProfile(
        { uid: profile.uid, email: profile.email },
        profile.username,
        values,
      );
      showSuccess('Profile saved', renamed ? 'Your new username is active.' : undefined);
      router.back();
    } catch (error) {
      if (error instanceof AppAuthError && error.code === 'username-taken') {
        setError('username', { message: authErrorMessage(error) });
      } else {
        showError('Could not save profile', authErrorMessage(error));
      }
    }
  });

  return (
    <Screen>
      <UsernameField control={fieldControl} />
      <SexField control={fieldControl} />
      <BirthdayField control={fieldControl} />
      <Text variant="caption" color="textSecondary">
        Your email ({profile?.email}) cannot be changed here.
      </Text>
      <Button title="Save changes" onPress={() => void onSubmit()} loading={isSubmitting} />
    </Screen>
  );
}
