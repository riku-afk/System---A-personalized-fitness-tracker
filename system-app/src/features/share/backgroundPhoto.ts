import * as ImagePicker from 'expo-image-picker';

import type { Photo } from '@/features/share/photoFrame';

/** What happened when the user tried to pick a picture for the card. */
export type PhotoResult =
  | { status: 'ok'; photo: Photo }
  | { status: 'cancelled' }
  | { status: 'denied' }
  | { status: 'unavailable' };

const OPTIONS: ImagePicker.ImagePickerOptions = {
  mediaTypes: ['images'],
  quality: 0.9,
};

function fromResult(result: ImagePicker.ImagePickerResult): PhotoResult {
  if (result.canceled) return { status: 'cancelled' };
  const asset = result.assets[0];
  if (!asset?.uri || !asset.width || !asset.height) return { status: 'cancelled' };
  return { status: 'ok', photo: { uri: asset.uri, width: asset.width, height: asset.height } };
}

/** Opens the camera. The permission is asked the first time, when the button is tapped. */
export async function takePhoto(): Promise<PhotoResult> {
  try {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) return { status: 'denied' };
    return fromResult(await ImagePicker.launchCameraAsync(OPTIONS));
  } catch {
    // No camera (a simulator, a browser without one) or the picker could not open.
    return { status: 'unavailable' };
  }
}

/** Opens the gallery. The system picker needs no permission on current phones. */
export async function choosePhoto(): Promise<PhotoResult> {
  try {
    return fromResult(await ImagePicker.launchImageLibraryAsync(OPTIONS));
  } catch {
    return { status: 'unavailable' };
  }
}
