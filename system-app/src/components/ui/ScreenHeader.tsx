import { View } from 'react-native';

import { Text } from '@/components/ui/Text';
import { spacing } from '@/theme';

export interface ScreenHeaderProps {
  /** Small uppercase line above the title: "Thursday · 10 December". */
  eyebrow: string;
  title: string;
}

/** Screen title block: an eyebrow line over a heavy display title. */
export function ScreenHeader({ eyebrow, title }: ScreenHeaderProps) {
  return (
    <View style={{ gap: spacing.xs }}>
      <Text variant="eyebrow" color="textSecondary">
        {eyebrow}
      </Text>
      <Text variant="display" accessibilityRole="header" numberOfLines={2}>
        {title}
      </Text>
    </View>
  );
}
