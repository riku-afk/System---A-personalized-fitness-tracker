import { Asset, requestPermissionsAsync } from 'expo-media-library';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';
import { captureRef } from 'react-native-view-shot';

import { EXPORT_WIDTH, SHAPE_RATIO, type CardOptions } from '@/features/share/cardData';

/**
 * Turns the card on screen into a picture file, then shares or saves it. Each function reports what
 * happened instead of throwing, so the screen only has to show the right message.
 */

export type ExportResult = 'done' | 'denied' | 'unavailable' | 'failed';

/** A photo background is a JPEG (smaller). Everything else keeps flat colors and transparency. */
function fileFormat(options: Pick<CardOptions, 'background' | 'sticker'>): 'jpg' | 'png' {
  return options.background === 'photo' && !options.sticker ? 'jpg' : 'png';
}

/** Draws the card at the export size (1080 px wide) into a file and returns its address. */
export async function renderCard(target: Parameters<typeof captureRef>[0], options: CardOptions) {
  const format = fileFormat(options);
  const uri = await captureRef(target, {
    format,
    quality: 0.95,
    result: Platform.OS === 'web' ? 'data-uri' : 'tmpfile',
    width: EXPORT_WIDTH,
    height: Math.round(EXPORT_WIDTH * SHAPE_RATIO[options.shape]),
    fileName: 'system-workout',
  });
  return { uri, format, mimeType: format === 'jpg' ? 'image/jpeg' : 'image/png' };
}

export async function shareCard(
  target: Parameters<typeof captureRef>[0],
  options: CardOptions,
): Promise<ExportResult> {
  try {
    const { uri, mimeType, format } = await renderCard(target, options);
    if (Platform.OS === 'web') return downloadFile(uri, `system-workout.${format}`);
    if (!(await Sharing.isAvailableAsync())) return 'unavailable';
    await Sharing.shareAsync(uri, {
      mimeType,
      dialogTitle: 'Share your workout',
      UTI: format === 'jpg' ? 'public.jpeg' : 'public.png',
    });
    return 'done';
  } catch {
    return 'failed';
  }
}

export async function saveCard(
  target: Parameters<typeof captureRef>[0],
  options: CardOptions,
): Promise<ExportResult> {
  if (Platform.OS === 'web') return shareCard(target, options);
  try {
    // Write-only access is enough to add a picture, and is the least the user has to allow.
    const permission = await requestPermissionsAsync(true);
    if (!permission.granted) return 'denied';
    const { uri } = await renderCard(target, options);
    await Asset.create(uri);
    return 'done';
  } catch {
    return 'failed';
  }
}

/** Web: hands the picture to the browser as a download. */
function downloadFile(dataUri: string, name: string): ExportResult {
  if (typeof document === 'undefined') return 'unavailable';
  const link = document.createElement('a');
  link.href = dataUri;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  return 'done';
}
