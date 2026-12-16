import { BundledImage } from '@/components/BundledImage';
import { StyleSheet, type StyleProp, type ImageStyle } from 'react-native';

const POSES = {
  portrait: {
    source: require('../../assets/system/mascot/portrait.png'),
    ratio: 470 / 522,
    label: 'Pip the plate beetle',
  },
  ready: {
    source: require('../../assets/system/mascot/ready.png'),
    ratio: 378 / 538,
    label: 'Pip, ready to train',
  },
  rest: {
    source: require('../../assets/system/mascot/rest.png'),
    ratio: 414 / 554,
    label: 'Pip, resting',
  },
  celebrate: {
    source: require('../../assets/system/mascot/celebrate.png'),
    ratio: 452 / 530,
    label: 'Pip, celebrating',
  },
} as const;

export type PipPose = keyof typeof POSES;

export interface PipProps {
  pose: PipPose;
  /** Height in dp. The width follows the artwork's aspect ratio. */
  height: number;
  style?: StyleProp<ImageStyle>;
  /**
   * Pip is decoration when nearby text already says what is going on, which is
   * almost always. Pass `false` to give the image a spoken label.
   */
  decorative?: boolean;
}

/** The mascot. One pose per panel; fitted with `contain` so the artwork is never stretched. */
export function Pip({ pose, height, style, decorative = true }: PipProps) {
  const { source, ratio, label } = POSES[pose];
  return (
    <BundledImage
      source={source}
      contentFit="contain"
      cachePolicy="memory-disk"
      accessible={decorative ? undefined : true}
      accessibilityLabel={decorative ? undefined : label}
      accessibilityElementsHidden={decorative}
      importantForAccessibility={decorative ? 'no-hide-descendants' : 'auto'}
      style={[styles.image, { height, width: height * ratio }, style]}
    />
  );
}

const styles = StyleSheet.create({ image: { alignSelf: 'center' } });
