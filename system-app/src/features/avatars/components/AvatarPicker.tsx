import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui';
import { AVATARS, type AvatarId } from '@/features/avatars/avatars';
import { Avatar } from '@/features/avatars/components/Avatar';
import { preloadAssets } from '@/lib/preloadAssets';
import { spacing } from '@/theme';
import { PressableScale } from '@/components/ui/PressableScale';

export interface AvatarPickerProps {
  value: AvatarId;
  onChange: (id: AvatarId) => void;
  label?: string;
}

/** Choose a profile picture from the ones that ship with the app. */
export function AvatarPicker({ value, onChange, label = 'Profile picture' }: AvatarPickerProps) {
  // Decode the avatars as soon as the picker is on screen, without waiting for the launch pass.
  useEffect(() => {
    void preloadAssets(AVATARS.map((avatar) => avatar.source));
  }, []);

  return (
    <View style={styles.wrap}>
      <Text variant="label" accessibilityRole="header">
        {label}
      </Text>
      <View accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.grid}>
        {AVATARS.map((avatar) => {
          const selected = avatar.id === value;
          return (
            <PressableScale
              key={avatar.id}
              accessibilityRole="radio"
              accessibilityLabel={avatar.label}
              accessibilityState={{ checked: selected }}
              onPress={() => onChange(avatar.id)}
              style={({ pressed }) => [styles.option, pressed && styles.pressed]}
            >
              <Avatar id={avatar.id} size={68} selected={selected} />
              <Text variant="caption" color={selected ? 'text' : 'textSecondary'}>
                {avatar.label}
              </Text>
            </PressableScale>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  // Three to a row on a phone.
  option: { width: '30%', flexGrow: 1, alignItems: 'center', gap: spacing.xs, minHeight: 96 },
  pressed: { opacity: 0.7 },
});
