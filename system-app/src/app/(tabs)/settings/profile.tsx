import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm, type Control } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';

import { Button, Card, LoadingCard, Screen, Text } from '@/components/ui';
import { AvatarPicker } from '@/features/avatars/components/AvatarPicker';
import { BirthdayField, SexField, UsernameField } from '@/features/auth/components/ProfileFields';
import { AppAuthError, authErrorMessage } from '@/features/auth/errors';
import { EraseGuestSheet } from '@/features/guest/components/EraseGuestSheet';
import { isGuestUid } from '@/features/guest/guestUser';
import { DeleteAccountSheet } from '@/features/settings/components/DeleteAccountSheet';
import { updateProfile } from '@/features/settings/api';
import { profileEditSchema, type ProfileEditValues, type ProfileSetupValues } from '@/lib/schemas';
import { SETTINGS_HREF } from '@/lib/routes';
import { useGoBack } from '@/lib/useGoBack';
import { showError, showSuccess } from '@/lib/toast';
import { useAuthStore } from '@/store/auth';
import { useAvatarId, useAvatarStore } from '@/store/avatar';
import { spacing, useTheme } from '@/theme';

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
  const goBack = useGoBack(SETTINGS_HREF);
  const { colors } = useTheme();
  const profile = useAuthStore((s) => s.profile);
  const [deleting, setDeleting] = useState(false);
  const guest = isGuestUid(profile?.uid);
  const savedAvatar = useAvatarId(profile?.uid);
  const [avatar, setAvatar] = useState(savedAvatar);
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
      useAvatarStore.getState().setAvatar(profile.uid, avatar);
      showSuccess('Profile saved', renamed ? 'Your new username is active.' : undefined);
      goBack();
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
      <AvatarPicker value={avatar} onChange={setAvatar} />
      <UsernameField control={fieldControl} />
      <SexField control={fieldControl} />
      <BirthdayField control={fieldControl} />
      {guest ? null : (
        <Text variant="caption" color="textSecondary">
          Your email ({profile?.email}) cannot be changed here.
        </Text>
      )}
      <Button title="Save changes" onPress={() => void onSubmit()} loading={isSubmitting} />

      <View style={styles.danger}>
        <Text variant="eyebrow" color="danger" accessibilityRole="header">
          Danger zone
        </Text>
        <Card style={{ borderColor: colors.danger }}>
          <Text color="textSecondary">
            {guest
              ? 'Erase the guest account and everything stored on this phone. All your progress will be lost forever. This cannot be undone.'
              : 'Delete your account and everything stored with it. All your progress will be lost forever. This cannot be undone.'}
          </Text>
          <Button
            title={guest ? 'Erase guest data' : 'Delete account'}
            variant="danger"
            onPress={() => setDeleting(true)}
          />
        </Card>
      </View>

      {guest ? (
        <EraseGuestSheet visible={deleting} onClose={() => setDeleting(false)} />
      ) : (
        <DeleteAccountSheet visible={deleting} onClose={() => setDeleting(false)} />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  danger: { gap: spacing.sm },
});
