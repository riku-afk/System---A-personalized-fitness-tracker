import { BundledImage } from '@/components/BundledImage';
import { StyleSheet, View } from 'react-native';

import { avatarById, type AvatarId } from '@/features/avatars/avatars';
import { useTheme } from '@/theme';

export interface AvatarProps {
  id: AvatarId;
  size?: number;
  /** Ring drawn around it, for the selected picture in the picker. */
  selected?: boolean;
}

/** A profile picture: the artwork on a light disc, so it reads in both color schemes. */
export function Avatar({ id, size = 48, selected = false }: AvatarProps) {
  const { colors } = useTheme();
  const avatar = avatarById(id);
  return (
    <View
      accessible={false}
      style={[
        styles.disc,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          borderColor: selected ? colors.primary : colors.border,
          borderWidth: selected ? 3 : 1,
        },
      ]}
    >
      <BundledImage
        source={avatar.source}
        accessible={false}
        contentFit="contain"
        cachePolicy="memory-disk"
        style={{ width: size * 0.82, height: size * 0.82 }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  // Pale lime in both schemes: the artwork is dark green and would vanish on a dark card.
  disc: { backgroundColor: '#DFEBC6', alignItems: 'center', justifyContent: 'center' },
});
