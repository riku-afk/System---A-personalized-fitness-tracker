import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, Card, Checkbox, Input, ModalSheet, Text } from '@/components/ui';
import {
  deleteAuthAccount,
  getCurrentUser,
  hasPasswordLogin,
  reauthenticateWithGoogle,
  reauthenticateWithPassword,
} from '@/features/auth/api';
import { AppAuthError, authErrorMessage } from '@/features/auth/errors';
import { syncReminders } from '@/features/settings/notifications';
import { deleteAccountData } from '@/features/settings/api';
import { showError, showSuccess } from '@/lib/toast';
import { useAuthStore } from '@/store/auth';
import { useAvatarStore } from '@/store/avatar';
import { useOnboardingStore } from '@/store/onboarding';
import { clearActiveSessionFor, resetUserStores } from '@/store/reset';
import { spacing, useTheme } from '@/theme';

export interface DeleteAccountSheetProps {
  visible: boolean;
  onClose: () => void;
}

type Step = 'verify' | 'confirm';

/** The warning shown at both steps. */
function LossNote() {
  const { colors } = useTheme();
  return (
    <Card style={{ borderColor: colors.danger }}>
      <Text variant="label" color="danger" accessibilityRole="alert">
        All your progress will be lost forever
      </Text>
      <Text color="textSecondary">
        Once your account is deleted, your profile, level and XP, weekly plan, workout history
        (including workouts that have not synced yet), plan backups and username are gone for good.
        This cannot be undone and nobody can bring it back.
      </Text>
    </Card>
  );
}

/**
 * Permanently deletes the account and its data, in two steps. First the user proves who
 * they are (their password, or Google again) and reads that all progress is lost forever;
 * then a separate button confirms. Only then is the data removed from the server and
 * the device, and finally the sign-in account itself.
 */
export function DeleteAccountSheet({ visible, onClose }: DeleteAccountSheetProps) {
  const usesPassword = hasPasswordLogin(getCurrentUser());
  const [step, setStep] = useState<Step>('verify');
  const [password, setPassword] = useState('');
  const [deleteSplits, setDeleteSplits] = useState(true);
  const [error, setError] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);

  const close = () => {
    if (busy) return;
    setPassword('');
    setError(undefined);
    setStep('verify');
    onClose();
  };

  /** Step 1: check the password, so a typo is caught before the final button. */
  const onContinue = async () => {
    const user = getCurrentUser();
    if (!user) return;
    if (!usesPassword) {
      setStep('confirm');
      return;
    }
    if (password.length === 0) {
      setError('Enter your password to continue');
      return;
    }
    setError(undefined);
    setBusy(true);
    try {
      await reauthenticateWithPassword(user, password);
      setStep('confirm');
    } catch (failure) {
      if (failure instanceof AppAuthError && failure.code === 'wrong-password') {
        setError(authErrorMessage(failure));
      } else {
        showError('Could not check your password', authErrorMessage(failure));
      }
    } finally {
      setBusy(false);
    }
  };

  /** Step 2: the final confirmation. */
  const onDelete = async () => {
    const user = getCurrentUser();
    if (!user) return;
    setBusy(true);
    const auth = useAuthStore.getState();
    try {
      // Signed in again right before deleting, as the sign-in provider requires it to be recent.
      if (usesPassword) await reauthenticateWithPassword(user, password);
      else await reauthenticateWithGoogle(user);

      // The profile disappears part-way through; keep the auth gate from sending the user to setup.
      auth.setDeletingAccount(true);
      await deleteAccountData(user.uid, { deleteSplits });
      await deleteAuthAccount();

      await syncReminders(null);
      clearActiveSessionFor(user.uid);
      useAvatarStore.getState().remove(user.uid);
      useOnboardingStore.getState().remove(user.uid);
      resetUserStores();
      showSuccess('Account deleted', 'Your account and its data were removed.');
    } catch (failure) {
      if (failure instanceof AppAuthError && failure.code === 'wrong-password') {
        // Changed elsewhere in the meantime: back to the password step.
        setError(authErrorMessage(failure));
        setStep('verify');
      } else {
        showError('Could not delete account', authErrorMessage(failure));
      }
      setBusy(false);
    } finally {
      auth.setDeletingAccount(false);
    }
  };

  return (
    <ModalSheet
      visible={visible}
      title={step === 'verify' ? 'Delete account' : 'Are you sure?'}
      onClose={close}
    >
      <View style={styles.body}>
        <LossNote />

        {step === 'verify' ? (
          <>
            <Checkbox
              checked={deleteSplits}
              onChange={setDeleteSplits}
              accessibilityLabel="Also delete the splits I published"
            >
              <Text>
                Also delete the splits I created.{' '}
                <Text color="textSecondary">
                  If you keep them, they stay public with your username as the author.
                </Text>
              </Text>
            </Checkbox>

            {usesPassword ? (
              <Input
                label="Confirm with your password"
                value={password}
                onChangeText={setPassword}
                error={error}
                secureTextEntry
                autoCapitalize="none"
                autoComplete="current-password"
                textContentType="password"
              />
            ) : (
              <Text color="textSecondary">
                You will be asked to sign in with Google to confirm.
              </Text>
            )}

            <Button
              title="Continue"
              variant="danger"
              loading={busy}
              onPress={() => void onContinue()}
            />
            <Button title="Cancel" variant="ghost" disabled={busy} onPress={close} />
          </>
        ) : (
          <>
            <Text accessibilityLiveRegion="polite">
              This is your last chance. Delete your account and everything in it forever?
            </Text>
            <Button
              title="Delete my account forever"
              variant="danger"
              loading={busy}
              onPress={() => void onDelete()}
            />
            <Button
              title="Go back"
              variant="ghost"
              disabled={busy}
              onPress={() => setStep('verify')}
            />
          </>
        )}
      </View>
    </ModalSheet>
  );
}

const styles = StyleSheet.create({
  body: { gap: spacing.md, padding: spacing.lg },
});
