import { type Href } from 'expo-router';

import { IconButton } from '@/components/ui/IconButton';
import { useGoBack } from '@/lib/useGoBack';

export interface BackButtonProps {
  /** Where to go when there is nothing to go back to (the page was opened directly). */
  fallback: Href;
}

/** The back button in the header of every screen that a main screen opens: just a chevron. */
export function BackButton({ fallback }: BackButtonProps) {
  const goBack = useGoBack(fallback);
  return <IconButton icon="back" label="Back" variant="plain" size={26} onPress={goBack} />;
}

/** Header options that give a screen the back button. Use as `options={backOptions(fallback)}`. */
export const backOptions = (fallback: Href) => ({
  headerLeft: () => <BackButton fallback={fallback} />,
});
