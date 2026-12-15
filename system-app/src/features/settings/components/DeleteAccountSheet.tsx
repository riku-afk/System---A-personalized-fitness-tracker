import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, Checkbox, Input, ModalSheet, Text } from '@/components/ui';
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
import { clearActiveSessionFor, resetUserStores } from '@/store/reset';
import { spacing } from '@/theme';

export interface DeleteAccountSheetProps {
  visible: boolean;
  onClose: () => void;
}

/**
 * Permanently deletes the account and its data. The user proves who they are
 * first (password, or Google again), then the data is removed from the device
 * and finally the sign-in account itself.
 */
export function DeleteAccountSheet({ visible, onClose }: DeleteAccountSheetProps) {
  const usesPassword = hasPasswordLogin(getCurrentUser());
  const [password, setPassword] = useState('');
  const [deleteSplits, setDeleteSplits] = useState(true);
  const [error, setError] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);

  const close = () => {
    if (busy) return;
    setPassword('');
    setError(undefined);
    onClose();
  };

  const onDelete = async () => {
    const user = getCurrentUser();
    if (!user) return;
    if (usesPassword && password.length === 0) {
      setError('Enter your password to confirm');
      return;
    }
    setError(undefined);
    setBusy(true);
    const auth = useAuthStore.getState();
    try {
      if (usesPassword) await reauthenticateWithPassword(user, password);
      else await reauthenticateWithGoogle(user);

      // The profile disappears part-way through; keep the auth gate from sending the user to setup.
      auth.setDeletingAccount(true);
      await deleteAccountData(user.uid, { deleteSplits });
      await deleteAuthAccount();

      await syncReminders(null);
      clearActiveSessionFor(user.uid);
      resetUserStores();
      showSuccess('Account deleted', 'Your account and its data were removed.');
    } catch (failure) {
      if (failure instanceof AppAuthError && failure.code === 'wrong-password') {
        setError(authErrorMessage(failure));
      } else {
        showError('Could not delete account', authErrorMessage(failure));
      }
      setBusy(false);
    } finally {
      auth.setDeletingAccount(false);
    }
  };

  return (
    <ModalSheet visible={visible} title="Delete account" onClose={close}>
      <View style={styles.body}>
        <Text>
          This permanently deletes your profile, weekly plan, workout history, plan backups and
          username. It cannot be undone.
        </Text>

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
          <Text color="textSecondary">You will be asked to sign in with Google to confirm.</Text>
        )}

        <Button
          title="Delete my account"
          variant="danger"
          loading={busy}
          onPress={() => void onDelete()}
        />
        <Button title="Cancel" variant="ghost" disabled={busy} onPress={close} />
      </View>
    </ModalSheet>
  );
}

const styles = StyleSheet.create({
  body: { gap: spacing.md, padding: spacing.lg },
});
