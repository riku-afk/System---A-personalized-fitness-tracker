import type { ImageSourcePropType } from 'react-native';

/**
 * The profile pictures to choose from. They ship inside the app (`assets/system/avatars`):
 * there is no file storage bucket, so only the chosen id is ever saved, never an image.
 */
export const AVATARS = [
  {
    id: 'classic',
    label: 'Classic',
    source: require('../../../assets/system/avatars/classic.png'),
  },
  {
    id: 'goggles',
    label: 'Goggles',
    source: require('../../../assets/system/avatars/goggles.png'),
  },
  {
    id: 'headphones',
    label: 'Headphones',
    source: require('../../../assets/system/avatars/headphones.png'),
  },
  { id: 'laurel', label: 'Laurel', source: require('../../../assets/system/avatars/laurel.png') },
  {
    id: 'sunrise',
    label: 'Sunrise',
    source: require('../../../assets/system/avatars/sunrise.png'),
  },
  {
    id: 'sweatband',
    label: 'Sweatband',
    source: require('../../../assets/system/avatars/sweatband.png'),
  },
] as const satisfies readonly { id: string; label: string; source: ImageSourcePropType }[];

export type AvatarId = (typeof AVATARS)[number]['id'];

export const DEFAULT_AVATAR: AvatarId = 'classic';

export function isAvatarId(value: unknown): value is AvatarId {
  return AVATARS.some((a) => a.id === value);
}

export function avatarById(id: AvatarId | null | undefined) {
  return AVATARS.find((a) => a.id === id) ?? AVATARS[0];
}
