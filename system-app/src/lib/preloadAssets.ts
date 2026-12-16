import { Image } from 'expo-image';

import { decodedImage, rememberImage } from '@/lib/decodedImages';

const requested = new Map<number, Promise<void>>();

/**
 * Decodes just these bundled pictures now, ahead of the everything-at-launch pass, so a screen
 * that is about to show them (the avatar picker) has them in memory when it appears. Pictures
 * that are already decoded, or already being decoded, are left alone. A failure is skipped.
 */
export function preloadAssets(assets: readonly unknown[]): Promise<void> {
  const loads = assets
    .filter((asset): asset is number => typeof asset === 'number')
    .map((asset) => {
      if (decodedImage(asset)) return Promise.resolve();
      let load = requested.get(asset);
      if (!load) {
        load = Image.loadAsync(asset)
          .then((image) => rememberImage(asset, image))
          .catch(() => undefined)
          .finally(() => requested.delete(asset));
        requested.set(asset, load);
      }
      return load;
    });
  return Promise.all(loads).then(() => undefined);
}
