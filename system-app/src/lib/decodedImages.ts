import type { ImageRef } from 'expo-image';

const images = new Map<number, ImageRef>();
const listeners = new Set<() => void>();

export const decodedImage = (asset: number) => images.get(asset);

export function rememberImage(asset: number, image: ImageRef) {
  images.set(asset, image);
  listeners.forEach((notify) => notify());
}

export function subscribeToImages(notify: () => void) {
  listeners.add(notify);
  return () => {
    listeners.delete(notify);
  };
}
