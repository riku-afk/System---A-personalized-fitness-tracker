import { Image } from 'expo-image';

import { IMAGE_ASSETS } from '@/lib/imageAssets';

/** Decoded pictures, held so the native image cache keeps them for the whole session. */
const held: unknown[] = [];
let started: Promise<void> | null = null;

/**
 * Decodes every bundled picture into memory once, up front. Screens then show them the
 * moment they mount, instead of each one decoding its pictures as you open it (which is
 * what made them pop in late when changing screens). Safe to call more than once; a picture
 * that fails to load is skipped.
 */
export function preloadImages(): Promise<void> {
  started ??= Promise.all(
    IMAGE_ASSETS.map((source) =>
      Image.loadAsync(source)
        .then((ref) => {
          held.push(ref);
        })
        .catch(() => undefined),
    ),
  ).then(() => undefined);
  return started;
}
