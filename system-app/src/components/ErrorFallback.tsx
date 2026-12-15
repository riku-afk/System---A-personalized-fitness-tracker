import { Button, Screen, Text } from '@/components/ui';

export interface ErrorFallbackProps {
  error: Error;
  retry: () => Promise<void> | void;
}

/**
 * Shown by the Expo Router error boundaries when a screen crashes, so the user
 * sees a way forward instead of a blank screen. A workout in progress is kept
 * on the device, so it is still there after retrying.
 */
export function ErrorFallback({ error, retry }: ErrorFallbackProps) {
  return (
    <Screen scroll={false}>
      <Text variant="title" accessibilityRole="header">
        Something went wrong
      </Text>
      <Text color="textSecondary">
        System ran into a problem showing this screen. Your data is safe, and a workout in progress
        is kept on this device.
      </Text>
      {__DEV__ ? <Text color="danger">{error.message}</Text> : null}
      <Button title="Try again" onPress={() => void retry()} />
    </Screen>
  );
}
