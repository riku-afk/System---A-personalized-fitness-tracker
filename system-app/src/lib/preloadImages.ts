import { Image } from 'expo-image';

import { rememberImage } from '@/lib/decodedImages';
import { IMAGE_ASSETS } from '@/lib/imageAssets';

let started: Promise<void> | null = null;

/** Limit simultaneous decodes so startup still has room to render the first screen. */
export function preloadImages(): Promise<void> {
  if (started) return started;
  const assets = IMAGE_ASSETS.values();
  async function loadNext() {
    for (const asset of assets) {
      try {
        const image = await Image.loadAsync(asset);
        rememberImage(asset, image);
      } catch {
        // The screen can still load the bundled file through its normal image loader.
      }
    }
  }
  started = Promise.all(Array.from({ length: 4 }, loadNext)).then(() => undefined);
  return started;
}
