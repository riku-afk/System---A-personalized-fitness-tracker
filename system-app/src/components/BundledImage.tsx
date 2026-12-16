import { Image, type ImageProps } from 'expo-image';
import { useSyncExternalStore } from 'react';

import { decodedImage, subscribeToImages } from '@/lib/decodedImages';

/** Draw the decoded asset when available, including when the splash timed out. */
export function BundledImage({ source, ...props }: ImageProps) {
  const snapshot = () => (typeof source === 'number' ? decodedImage(source) : undefined);
  const image = useSyncExternalStore(subscribeToImages, snapshot, snapshot);
  return <Image cachePolicy="memory-disk" {...props} source={image ?? source} />;
}
