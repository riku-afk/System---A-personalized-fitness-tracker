import '@/lib/webDevWarnings';
import { backOptions } from '@/components/nav/BackButton';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider, useRouter, type Theme } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { AppToast } from '@/components/AppToast';
import { ErrorFallback } from '@/components/ErrorFallback';
import { Button, Screen, Text } from '@/components/ui';
import { signOutUser } from '@/features/auth/api';
import { useAuthSession } from '@/features/auth/useAuthSession';
import { NAME_PIP_HREF, PIP_HREF } from '@/lib/routes';
import { useAuthStatus, useAuthStore } from '@/store/auth';
import { useImagesPreloaded } from '@/lib/useImagesPreloaded';
import { useOnboardingHydrated, useOnboardingStore } from '@/store/onboarding';
import { FONT_ASSETS, useTheme } from '@/theme';

SplashScreen.preventAutoHideAsync();

/** Expo Router shows this when anything below the root layout crashes. */
export { ErrorFallback as ErrorBoundary };

export default function RootLayout() {
  const { scheme, colors } = useTheme();
  useAuthSession();
  const status = useAuthStatus();
  // A new account sees the walkthrough once, before the app proper.
  const onboardingLoaded = useOnboardingHydrated();
  const onboarding = useOnboardingStore((s) => s.awaiting);
  // Everyone gets a Pip, so a user without one is asked to name it before the app proper.
  const needsPet = useAuthStore((s) => s.profile !== null && s.profile.pet === null);
  const router = useRouter();
  const wasOnboarding = useRef(false);
  const wasNeedingPet = useRef(false);

  // The guards below swap the app for the walkthrough, but the router does not pick the new
  // screen by itself: send it there, and back to Home once it is finished or skipped.
  useEffect(() => {
    if (status !== 'ready' || !onboardingLoaded) return;
    if (onboarding) router.replace('/onboarding');
    else if (wasOnboarding.current) router.replace('/');
    wasOnboarding.current = onboarding;
  }, [status, onboardingLoaded, onboarding, router]);

  // The name step comes after the walkthrough; once Pip has hatched, its screen shows the guide.
  const namingPet = status === 'ready' && !onboarding && needsPet;
  useEffect(() => {
    if (status !== 'ready' || !onboardingLoaded || onboarding) return;
    if (namingPet) router.replace(NAME_PIP_HREF);
    else if (wasNeedingPet.current) router.replace(PIP_HREF);
    wasNeedingPet.current = namingPet;
  }, [status, onboardingLoaded, onboarding, namingPet, router]);
  // The splash stays up until the pictures are decoded, so screens open with them already there.
  const imagesReady = useImagesPreloaded();
  // ...and until the fonts are in, so text never flashes in the system face first. If they fail
  // to load the app still opens, in the system face.
  const [fontsLoaded, fontError] = useFonts(FONT_ASSETS);
  const fontsReady = fontsLoaded || fontError !== null;

  useEffect(() => {
    if (status !== 'loading' && onboardingLoaded && imagesReady && fontsReady)
      void SplashScreen.hideAsync();
  }, [status, onboardingLoaded, imagesReady, fontsReady]);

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
        {status === 'loading' || !onboardingLoaded || !fontsReady ? null : status === 'error' ? (
          <ProfileLoadError />
        ) : (
          // Auth gate: signed out -> (auth), incomplete profile -> setup, otherwise -> (tabs).
          <Stack screenOptions={{ headerShown: false, animation: 'fade' }}>
            <Stack.Protected guard={status === 'ready' && !onboarding && !needsPet}>
              <Stack.Screen name="(tabs)" />
            </Stack.Protected>
            <Stack.Protected guard={namingPet}>
              <Stack.Screen name="name-pip" />
            </Stack.Protected>
            <Stack.Protected guard={status === 'ready' && onboarding}>
              <Stack.Screen name="onboarding" />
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
