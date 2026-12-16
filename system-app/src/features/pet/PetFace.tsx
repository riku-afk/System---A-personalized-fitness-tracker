import Svg, { Ellipse, Path } from 'react-native-svg';

import type { PetMood, PetStage } from '../../../assets/system/pet';

// Coordinates on a 256-unit copy of the registered sprite canvas.
type Oval = [number, number, number, number];
type Face = { eyes: Oval[]; mouth: Oval };
const faces: Record<PetStage, Record<PetMood, Face>> = {
  baby: {
    neutral: {
      eyes: [
        [109, 149, 16, 20],
        [157, 148, 13, 19],
      ],
      mouth: [137, 162, 11, 6],
    },
    happy: { eyes: [], mouth: [136, 161, 11, 6] },
    hungry: {
      eyes: [
        [109, 149, 16, 20],
        [157, 146, 14, 20],
      ],
      mouth: [137, 165, 8, 10],
    },
    sad: {
      eyes: [
        [109, 158, 17, 15],
        [157, 158, 15, 16],
      ],
      mouth: [136, 170, 11, 6],
    },
  },
  child: {
    neutral: {
      eyes: [
        [110, 131, 13, 17],
        [156, 130, 11, 16],
      ],
      mouth: [136, 142, 10, 5],
    },
    happy: { eyes: [], mouth: [132, 142, 12, 8] },
    hungry: {
      eyes: [
        [110, 131, 14, 17],
        [155, 129, 12, 16],
      ],
      mouth: [136, 144, 8, 6],
    },
    sad: {
      eyes: [
        [111, 138, 14, 13],
        [156, 138, 12, 13],
      ],
      mouth: [135, 147, 9, 5],
    },
  },
  teen: {
    neutral: {
      eyes: [
        [119, 84, 9, 11],
        [147, 83, 7, 10],
      ],
      mouth: [134, 93, 6, 4],
    },
    happy: { eyes: [], mouth: [135, 93, 8, 6] },
    hungry: {
      eyes: [
        [120, 84, 10, 11],
        [146, 82, 8, 10],
      ],
      mouth: [135, 94, 5, 6],
    },
    sad: {
      eyes: [
        [119, 91, 10, 9],
        [146, 92, 8, 8],
      ],
      mouth: [133, 99, 6, 4],
    },
  },
  adult: {
    neutral: {
      eyes: [
        [112, 92, 13, 15],
        [155, 90, 10, 14],
      ],
      mouth: [137, 102, 11, 6],
    },
    happy: { eyes: [], mouth: [136, 102, 11, 8] },
    hungry: {
      eyes: [
        [113, 87, 14, 17],
        [154, 85, 13, 15],
      ],
      mouth: [138, 101, 7, 7],
    },
    sad: {
      eyes: [
        [115, 96, 15, 14],
        [158, 96, 13, 13],
      ],
      mouth: [139, 106, 10, 6],
    },
  },
};

export function PetFace({
  stage,
  mood,
  size,
  closed,
  chewing,
}: {
  stage: PetStage;
  mood: PetMood;
  size: number;
  closed: boolean;
  chewing: boolean;
}) {
  const {
    eyes,
    mouth: [x, y, rx, ry],
  } = faces[stage][mood];
  if (!chewing && (!closed || !eyes.length)) return null;
  return (
    <Svg
      testID="pet-expression"
      width={size}
      height={size}
      viewBox="0 0 256 256"
      style={{ position: 'absolute' }}
      pointerEvents="none"
    >
      {closed &&
        eyes.map(([cx, cy, w, h]) => (
          <Ellipse key={cx} cx={cx} cy={cy} rx={w} ry={h} fill="#122515" />
        ))}
      {closed &&
        eyes.map(([cx, cy, w]) => (
          <Path
            key={cx}
            d={`M ${cx - w * 0.72} ${cy + 1} q ${w * 0.7} 5 ${w * 1.4} -1`}
            stroke="#ffdfa7"
            strokeWidth={w * 0.16}
            strokeLinecap="round"
            fill="none"
          />
        ))}
      {chewing && <Ellipse cx={x} cy={y} rx={rx} ry={ry} fill="#122515" />}
      {chewing && <Ellipse cx={x} cy={y} rx={rx * 0.5} ry={ry * 0.84} fill="#e8aa76" />}
    </Svg>
  );
}

export function mouthHeight(stage: PetStage, mood: PetMood) {
  return faces[stage][mood].mouth[1] / 256;
}
