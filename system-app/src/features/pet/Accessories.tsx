import { StyleSheet } from 'react-native';
import Svg, { G, Path, Ellipse, Circle, Rect } from 'react-native-svg';
import { featurePanel, lightPalette as palette } from '@/theme';
import type { PetMood, PetStage } from './pet';
import { COSMETICS, SLOTS, type Outfit } from './cosmetics';

// Registered to the same 256-unit canvas as PetFace. The adult cap sits between its horns.
const anchors = {
  baby: { x: 133, eyes: 149, neck: 185, head: 121, faceScale: 1.03, neckScale: 1, hatScale: 0.9 },
  child: {
    x: 132,
    eyes: 130,
    neck: 161,
    head: 108,
    faceScale: 0.94,
    neckScale: 0.9,
    hatScale: 0.78,
  },
  teen: { x: 132, eyes: 84, neck: 104, head: 72, faceScale: 0.61, neckScale: 0.57, hatScale: 0.52 },
  adult: {
    x: 133,
    eyes: 91,
    neck: 120,
    head: 74,
    faceScale: 0.92,
    neckScale: 0.92,
    hatScale: 0.73,
  },
};
const ink = featurePanel.text,
  gold = palette.musclePrimary,
  lime = featurePanel.background;
export function outfitDescription(outfit: Outfit) {
  return SLOTS.flatMap((slot) => {
    const id = outfit[slot];
    return id ? [COSMETICS[id].label.toLowerCase()] : [];
  }).join(', ');
}
export function Accessories({
  stage,
  mood,
  size,
  outfit,
}: {
  stage: PetStage;
  mood: PetMood;
  size: number;
  outfit: Outfit;
}) {
  if (!SLOTS.some((slot) => outfit[slot])) return null;
  const a = anchors[stage],
    sad = mood === 'sad' ? 6 : 0;
  const { face, head, neck } = outfit;
  return (
    <Svg
      pointerEvents="none"
      accessible={false}
      width={size}
      height={size}
      viewBox="0 0 256 256"
      style={StyleSheet.absoluteFill}
    >
      <G
        transform={`translate(${a.x - 4} ${a.neck + sad * 0.4}) scale(${a.neckScale})`}
        stroke={ink}
        strokeWidth={2}
        strokeLinejoin="round"
      >
        {neck === 'bandana' && (
          <>
            <Path d="M-29 -4 Q0 6 28 -4 L8 19 -15 10Z" fill={palette.danger} />
            <Path d="M-17 2 Q0 9 15 5" fill="none" stroke={palette.onDanger} strokeWidth={1.6} />
          </>
        )}
        {neck === 'scarf' && (
          <>
            <Path d="M10 1 L21 2 26 22 16 20Z" fill={palette.primary} />
            <Path d="M-28 -5 Q0 2 27 -5 L26 4 Q0 12 -27 3Z" fill={lime} />
            <Path d="M17 13 l7 2" stroke={lime} />
          </>
        )}
        {neck === 'chain' && (
          <>
            <Path d="M-27 -3 Q0 23 27 -3" fill="none" strokeWidth={5} />
            <Path
              d="M-27 -3 Q0 23 27 -3"
              fill="none"
              stroke={gold}
              strokeWidth={3.6}
              strokeDasharray="4 1"
            />
            <Circle cy={12} r={5} fill={gold} />
            <Circle cy={12} r={1.5} fill={ink} />
          </>
        )}
      </G>
      {face && (
        <G
          transform={`translate(${a.x} ${a.eyes + sad}) scale(${a.faceScale})`}
          stroke={face === 'glasses' ? gold : ink}
          strokeWidth={face === 'glasses' ? 2.3 : 3}
          fill="none"
        >
          <Path d="M-9 -1 Q0 -6 9 -1 M-38 -4 l-6 -4 M37 -4 l5 -4" />
          {[-22, 22].map((x) =>
            face === 'glasses' ? (
              <Ellipse key={x} cx={x} rx={14} ry={13} />
            ) : (
              <Rect
                key={x}
                x={x - 15}
                y={-10}
                width={30}
                height={21}
                rx={face === 'goggles' ? 6 : 9}
                fill={face === 'goggles' ? lime : ink}
                fillOpacity={face === 'goggles' ? 0.12 : 0.32}
                stroke={face === 'goggles' ? lime : ink}
              />
            ),
          )}
        </G>
      )}
      <G
        transform={`translate(${a.x - 4} ${a.head + sad * 0.35}) scale(${a.hatScale})`}
        stroke={ink}
        strokeWidth={2.2}
        strokeLinejoin="round"
      >
        {head === 'sweatband' && (
          <>
            <Path d="M-24 0 Q0 -8 24 0 L23 7 Q0 1 -23 7Z" fill={lime} />
            <Path d="M-21 3 Q0 -3 21 3" fill="none" stroke={palette.primary} />
          </>
        )}
        {head === 'beanie' && (
          <>
            <Path d="M-23 1 Q-22 -25 0 -26 Q21 -23 23 1Z" fill={palette.primary} />
            <Path d="M-23 -2 Q0 -7 23 -2 L23 6 Q0 2 -23 6Z" fill={lime} />
            <Path
              d="M-10 -10 Q-10 -18 -3 -22 M6 -21 Q13 -15 13 -9"
              fill="none"
              stroke={lime}
              strokeWidth={1.5}
            />
          </>
        )}
        {head === 'crown' && (
          <>
            <Path d="M-22 -16 L-10 -9 0 -24 10 -9 22 -16 18 3 Q0 7 -18 3Z" fill={gold} />
            <Path d="M-16 0 Q0 4 16 0" fill="none" />
            <Circle cy={-5} r={3} fill={palette.danger} />
          </>
        )}
      </G>
    </Svg>
  );
}
