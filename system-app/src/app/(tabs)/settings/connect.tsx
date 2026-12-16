import { zodResolver } from '@hookform/resolvers/zod';
import type { User } from '@firebase/auth';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { View } from 'react-native';

import { Button, Card, Input, Screen, SegmentedControl, Text } from '@/components/ui';
import { AppAuthError, authErrorMessage } from '@/features/auth/errors';
import type { CloudSummary, ImportProgress } from '@/features/guest/api';
import { ConflictSheet } from '@/features/guest/components/ConflictSheet';
import {
  abandon,
  chooseUsername,
  describeGuest,
  resolveConflict,
  startConnect,
  type ConflictChoice,
  type ConnectMethod,
  type ConnectStep,
} from '@/features/guest/connect';
import { isGuestUid } from '@/features/guest/guestUser';
import {
  connectCreateSchema,
  loginSchema,
  normalizeUsername,
  usernameSchema,
  type ConnectCreateValues,
  type LoginValues,
} from '@/lib/schemas';
import { SETTINGS_HREF } from '@/lib/routes';
import { showError, showSuccess } from '@/lib/toast';
import { useGoBack } from '@/lib/useGoBack';
import { useAuthStore } from '@/store/auth';
import { useGuestStore } from '@/store/guest';
import { spacing } from '@/theme';

type Mode = 'create' | 'login';

const MODES = [
  { value: 'create', label: 'Create account' },
  { value: 'login', label: 'Log in' },
] as const;

type Waiting =
  { kind: 'username'; user: User } | { kind: 'conflict'; user: User; cloud: CloudSummary } | null;

/**
 * Connects the guest account to Google or an email account and moves its data over. For
 * someone already signed in who still has guest data on this phone, it offers to import it.
 */
export default function ConnectScreen() {
  const goBack = useGoBack(SETTINGS_HREF);
  const guest = useAuthStore((s) => isGuestUid(s.user?.uid));
  const hasGuestData = useGuestStore((s) => s.profile !== null);
  const guestName = useGuestStore((s) => s.profile?.username ?? '');

  const [mode, setMode] = useState<Mode>('create');
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<ImportProgress | null>(null);
  const [waiting, setWaiting] = useState<Waiting>(null);
  const [username, setUsername] = useState('');
  const [usernameError, setUsernameError] = useState<string | undefined>();
  // Only a sign-in made here is undone if the user backs out.
  const [signedInHere, setSignedInHere] = useState(false);

  const create = useForm<ConnectCreateValues>({
    resolver: zodResolver(connectCreateSchema),
    defaultValues: { username: guestName, email: '', password: '', confirmPassword: '' },
  });
  const login = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { identifier: '', password: '' },
  });

  if (!hasGuestData) {
    return (
      <Screen>
        <Text variant="title">Nothing to connect</Text>
        <Text color="textSecondary">There is no guest data on this phone.</Text>
        <Button title="Back to settings" onPress={goBack} />
      </Screen>
    );
  }

  /** Applies what the connect flow reported: finished, or it needs an answer. */
  const handle = (step: ConnectStep) => {
    if (step.status === 'done') {
      showSuccess('Account connected', 'Your data is now saved to your account.');
      goBack();
    } else if (step.status === 'username-taken') {
      setUsername(guestName);
      setUsernameError(authErrorMessage(new AppAuthError('username-taken')));
      setWaiting({ kind: 'username', user: step.user });
    } else if (step.status === 'conflict') {
      setWaiting({ kind: 'conflict', user: step.user, cloud: step.cloud });
    }
  };

  const run = async (work: () => Promise<ConnectStep>, method?: ConnectMethod['kind']) => {
    setBusy(true);
    setProgress(null);
    try {
      const step = await work();
      if (method && method !== 'current' && step.status !== 'cancelled') setSignedInHere(true);
      handle(step);
    } catch (error) {
      if (error instanceof AppAuthError && error.code === 'username-taken' && method === 'create') {
        create.setError('username', { message: authErrorMessage(error) });
      } else {
        showError('Could not connect', authErrorMessage(error));
      }
      // A failure after the user answered a question: back out, signing out of an account made here.
      await abandon(waiting !== null && signedInHere);
      setWaiting(null);
    } finally {
      setBusy(false);
    }
  };

  const connect = (method: ConnectMethod) =>
    run(() => startConnect(method, setProgress), method.kind);

  const onCreate = create.handleSubmit((values) =>
    connect({
      kind: 'create',
      email: values.email,
      password: values.password,
      username: values.username,
    }),
  );
  const onLogin = login.handleSubmit((values) =>
    connect({ kind: 'login', identifier: values.identifier, password: values.password }),
  );

  const onUsername = async () => {
    if (waiting?.kind !== 'username') return;
    const parsed = usernameSchema.safeParse(normalizeUsername(username));
    if (!parsed.success) {
      setUsernameError(parsed.error.issues[0]?.message);
      return;
    }
    await run(() => chooseUsername(waiting.user, username, setProgress));
  };

  const onChoose = (choice: ConflictChoice) => {
    if (waiting?.kind !== 'conflict') return;
    const { user, cloud } = waiting;
    void run(() => resolveConflict(user, choice, cloud, setProgress));
  };

  const cancelWaiting = async () => {
    await abandon(signedInHere);
    setSignedInHere(false);
    setWaiting(null);
  };

  const phone = describeGuest();

  return (
    <Screen>
      <View style={{ gap: spacing.xs }}>
        <Text variant="title" accessibilityRole="header">
          {guest ? 'Connect an account' : 'Import guest data'}
        </Text>
        <Text color="textSecondary">
          {guest
            ? 'Sign in and your plan, workouts, level and badges move from this phone to your account, so they are safe and available on any device.'
            : 'Workouts and progress from guest mode are still on this phone. Move them into the account you are signed in to.'}
        </Text>
      </View>

      {busy ? (
        <Card>
          <Text variant="label" accessibilityLiveRegion="polite">
            {progress && progress.total > 0
              ? `Moving workouts: ${progress.done} of ${progress.total}`
              : 'Connecting...'}
          </Text>
          <Text variant="caption" color="textSecondary">
            Keep the app open. Your data stays on this phone until everything has arrived.
          </Text>
        </Card>
      ) : null}

      {waiting?.kind === 'username' ? (
        <View style={{ gap: spacing.md }}>
          <Input
            label="Choose a username"
            value={username}
            onChangeText={(text) => {
              setUsername(text.toLowerCase());
              setUsernameError(undefined);
            }}
            error={usernameError}
            autoCapitalize="none"
            autoCorrect={false}
            placeholder="3-20 letters, numbers or _"
          />
          <Button title="Continue" loading={busy} onPress={() => void onUsername()} />
          <Button
            title="Cancel"
            variant="ghost"
            disabled={busy}
            onPress={() => void cancelWaiting()}
          />
        </View>
      ) : null}

      {!waiting && !busy && guest ? (
        <>
          <Button
            title="Continue with Google"
            variant="secondary"
            onPress={() => void connect({ kind: 'google' })}
          />
          <SegmentedControl label="With email" options={MODES} value={mode} onChange={setMode} />
          {mode === 'create' ? (
            <>
              <Controller
                control={create.control}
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
                  />
                )}
              />
              <Controller
                control={create.control}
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
              <Controller
                control={create.control}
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
                control={create.control}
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
                    onSubmitEditing={() => void onCreate()}
                  />
                )}
              />
              <Button title="Create account and move my data" onPress={() => void onCreate()} />
            </>
          ) : (
            <>
              <Controller
                control={login.control}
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
                control={login.control}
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
                    onSubmitEditing={() => void onLogin()}
                  />
                )}
              />
              <Button title="Log in and move my data" onPress={() => void onLogin()} />
            </>
          )}
        </>
      ) : null}

      {!waiting && !busy && !guest ? (
        <Button title="Import to this account" onPress={() => void connect({ kind: 'current' })} />
      ) : null}

      {waiting?.kind === 'conflict' && phone ? (
        <ConflictSheet
          visible
          cloud={waiting.cloud}
          phone={phone}
          busy={busy}
          onChoose={onChoose}
          onCancel={() => void cancelWaiting()}
        />
      ) : null}
    </Screen>
  );
}
