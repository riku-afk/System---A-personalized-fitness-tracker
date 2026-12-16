import type { ReactNode } from 'react';
import { View } from 'react-native';

import { Text } from '@/components/ui/Text';
import { spacing } from '@/theme';

export interface ScreenHeaderProps {
  /** Small uppercase line above the title: "Thursday · 10 December". */
  eyebrow: string;
  title: string;
  /** Shown at the end of the header row, e.g. the user's avatar. */
  trailing?: ReactNode;
}

/** Screen title block: an eyebrow line over a heavy display title. */
export function ScreenHeader({ eyebrow, title, trailing }: ScreenHeaderProps) {
  const text = (
    <View style={{ gap: spacing.xs, flex: trailing ? 1 : undefined }}>
      <Text variant="eyebrow" color="textSecondary">
        {eyebrow}
      </Text>
      <Text variant="display" accessibilityRole="header" numberOfLines={2}>
        {title}
      </Text>
    </View>
  );
  if (!trailing) return text;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
      {text}
      {trailing}
    </View>
  );
}
