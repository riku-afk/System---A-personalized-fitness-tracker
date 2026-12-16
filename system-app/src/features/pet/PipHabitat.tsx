import { BundledImage } from '@/components/BundledImage';
import { StyleSheet } from 'react-native';

const assets = {
  day: require('../../../assets/system/pet/clearing-day.webp') as number,
  night: require('../../../assets/system/pet/clearing-night.webp') as number,
};

export function PipHabitatBackground({ now }: { now: number }) {
  const hour = new Date(now).getHours();
  return (
    <BundledImage
      source={hour >= 6 && hour < 18 ? assets.day : assets.night}
      style={StyleSheet.absoluteFill}
      contentFit="cover"
      cachePolicy="memory-disk"
      accessible={false}
      pointerEvents="none"
    />
  );
}
