/**
 * Every bundled picture the app draws: mascot, tab icons, achievement glyphs, avatars and the
 * full-width artwork. `require.context` lists whatever is in these folders, so a new picture
 * is preloaded without anyone remembering to add it here. App icons and the splash mark are
 * left out: the system draws those.
 */
const context = require.context(
  '../../assets/system',
  true,
  /^\.\/(((achievements|avatars|mascot|navigation|pet)\/.+\.png)|((pet\/)?[^/]+\.webp))$/,
);

/** Metro asset ids, ready to hand to `<Image source>`. */
export const IMAGE_ASSETS: number[] = context.keys().map((key) => context(key) as number);
