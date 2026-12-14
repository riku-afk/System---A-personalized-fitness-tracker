import { StyleSheet, View } from 'react-native';
import Body, { type ExtendedBodyPart } from 'react-native-body-highlighter';

import type { BodySide } from '@/features/plan/anatomy';
import type { Sex } from '@/lib/schemas';
import { useTheme } from '@/theme';

export interface AnatomyMapProps {
  sex: Sex;
  side: BodySide;
  /** Regions to color. `intensity` picks an entry of `colors`, starting at 1. */
  data: ExtendedBodyPart[];
  colors: readonly string[];
  /** 1 = 200x400. */
  scale?: number;
  /** Spoken description of what is highlighted. */
  accessibilityLabel: string;
}

/** Sex-specific front/back body diagram. All colors come from the theme. */
export function AnatomyMap({
  sex,
  side,
  data,
  colors,
  scale = 0.85,
  accessibilityLabel,
}: AnatomyMapProps) {
  const theme = useTheme();

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
      style={styles.center}
    >
      <Body
        data={data}
        colors={colors}
        gender={sex}
        side={side}
        scale={scale}
        border={theme.colors.border}
        defaultFill={theme.colors.muscleIdle}
      />
    </View>
  );
}

const styles = StyleSheet.create({ center: { alignItems: 'center' } });
