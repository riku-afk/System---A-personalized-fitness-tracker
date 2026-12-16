import { backOptions } from '@/components/nav/BackButton';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider, type Theme } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { AppToast } from '@/components/AppToast';
import { ErrorFallback } from '@/components/ErrorFallback';
import { Button, Screen, Text } from '@/components/ui';
import { signOutUser } from '@/features/auth/api';
import { useAuthSession } from '@/features/auth/useAuthSession';
import { useAuthStatus, useAuthStore } from '@/store/auth';
import { useImagesPreloaded } from '@/lib/useImagesPreloaded';
import { useTheme } from '@/theme';

SplashScreen.preventAutoHideAsync();

/** Expo Router shows this when anything below the root layout crashes. */
export { ErrorFallback as ErrorBoundary };

export default function RootLayout() {
  const { scheme, colors } = useTheme();
  useAuthSession();
  const status = useAuthStatus();
  // The splash stays up until the pictures are decoded, so screens open with them already there.
  const imagesReady = useImagesPreloaded();

  useEffect(() => {
    if (status !== 'loading' && imagesReady) void SplashScreen.hideAsync();
  }, [status, imagesReady]);

  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  const navTheme: Theme = {
    ...base,
    colors: {
      ...base.colors,
      background: colors.background,
      card: colors.surface,
      text: colors.text,
      border: colors.border,
      primary: colors.primary,
    },
  };

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ThemeProvider value={navTheme}>
        <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
        {status === 'loading' ? null : status === 'error' ? (
          <ProfileLoadError />
        ) : (
          // Auth gate: signed out -> (auth), incomplete profile -> setup, otherwise -> (tabs).
          <Stack screenOptions={{ headerShown: false }}>
            <Stack.Protected guard={status === 'ready'}>
              <Stack.Screen name="(tabs)" />
            </Stack.Protected>
            <Stack.Protected guard={status === 'signedOut'}>
              <Stack.Screen name="(auth)/login" />
              <Stack.Screen name="(auth)/register" />
              <Stack.Screen name="(auth)/forgot-password" />
            </Stack.Protected>
            <Stack.Protected guard={status === 'needsProfile'}>
              <Stack.Screen name="(auth)/profile-setup" />
            </Stack.Protected>
            <Stack.Screen
              name="privacy"
              options={{ headerShown: true, title: 'Privacy Policy', ...backOptions('/') }}
            />
            <Stack.Screen
              name="terms"
              options={{ headerShown: true, title: 'Terms of Service', ...backOptions('/') }}
            />
          </Stack>
        )}
        <AppToast />
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}

function ProfileLoadError() {
  const error = useAuthStore((s) => s.error);
  const retry = useAuthStore((s) => s.retry);

  return (
    <Screen scroll={false}>
      <Text variant="title" accessibilityRole="header">
        We could not load your profile
      </Text>
      <Text color="textSecondary">{error}</Text>
      <Button title="Try again" onPress={retry} />
      <Button title="Log out" variant="ghost" onPress={() => void signOutUser()} />
    </Screen>
  );
}
