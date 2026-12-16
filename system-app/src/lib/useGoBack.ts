import { useNavigation, useRouter, type Href } from 'expo-router';
import { useCallback } from 'react';

/**
 * Goes back one screen. When this screen is the first one in its stack (the page was opened
 * or reloaded directly) it goes to `fallback` instead.
 *
 * `router.canGoBack()` is not enough for that: inside a tab it is also true when the tab bar
 * could go back to the Home tab, which is where saving used to drop people.
 */
export function useGoBack(fallback: Href) {
  const router = useRouter();
  const navigation = useNavigation();
  return useCallback(() => {
    if ((navigation.getState()?.index ?? 0) > 0) router.back();
    else router.replace(fallback);
  }, [navigation, router, fallback]);
}
