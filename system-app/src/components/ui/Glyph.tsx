import { Platform } from 'react-native';
import Svg, { Path } from 'react-native-svg';

/** Stroke icons on a 24 x 24 grid. They take whatever colour you pass, so they follow the theme. */
const STROKES = {
  check: ['m5 12.5 4.5 4.5L19 7.5'],
  chevronRight: ['m9 5 7 7-7 7'],
  chevronDown: ['m5 9 7 7 7-7'],
  plus: ['M12 5v14', 'M5 12h14'],
  minus: ['M5 12h14'],
  close: ['m6 6 12 12', 'M18 6 6 18'],
  list: ['M9 6.5h11', 'M9 12h11', 'M9 17.5h11', 'M4.5 6.5h.01', 'M4.5 12h.01', 'M4.5 17.5h.01'],
  flame: [
    'M12 3.2c.7 3.2-4 5-4 9.6a4 4 0 0 0 8 0c0-1.8-.8-2.8-1.7-3.8-.1 1.3-.6 2-1.5 2.4.7-2.9-.1-5.6-.8-8.2z',
  ],
  search: ['M11 17.5a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13', 'm16 16 4 4'],
} as const;

/** Drawn filled rather than stroked. */
const FILLED = {
  play: 'M8 5.2v13.6a.6.6 0 0 0 .9.5l10.6-6.8a.6.6 0 0 0 0-1L8.9 4.7a.6.6 0 0 0-.9.5z',
} as const;

export type GlyphName = keyof typeof STROKES | keyof typeof FILLED;

export interface GlyphProps {
  name: GlyphName;
  size?: number;
  color: string;
  strokeWidth?: number;
}

/**
 * Decorative, so screen readers skip it. The web build of react-native-svg does not know the
 * native props and would hand them to the DOM (React warns), so it gets `aria-hidden` instead.
 */
const HIDDEN_FROM_READERS =
  Platform.OS === 'web'
    ? ({ 'aria-hidden': true } as const)
    : ({
        accessibilityElementsHidden: true,
        importantForAccessibility: 'no-hide-descendants',
      } as const);

/** Decorative: the control or text next to it carries the meaning. */
export function Glyph({ name, size = 20, color, strokeWidth = 2 }: GlyphProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" {...HIDDEN_FROM_READERS}>
      {name in FILLED ? (
        <Path d={FILLED[name as keyof typeof FILLED]} fill={color} />
      ) : (
        STROKES[name as keyof typeof STROKES].map((d) => (
          <Path
            key={d}
            d={d}
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ))
      )}
    </Svg>
  );
}
