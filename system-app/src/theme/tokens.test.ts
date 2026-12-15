import { compactTouchTarget, darkPalette, lightPalette, minTouchTarget, spacing } from './tokens';

/** WCAG relative luminance contrast ratio between two #RRGGBB colors. */
function contrast(a: string, b: string): number {
  const lum = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

describe.each([
  ['light', lightPalette],
  ['dark', darkPalette],
])('%s palette', (_name, p) => {
  it('has readable body text on background and surface', () => {
    expect(contrast(p.text, p.background)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(p.text, p.surface)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(p.textSecondary, p.background)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(p.textSecondary, p.surface)).toBeGreaterThanOrEqual(4.5);
  });

  it('has readable button labels', () => {
    expect(contrast(p.onPrimary, p.primary)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(p.onDanger, p.danger)).toBeGreaterThanOrEqual(4.5);
  });

  it('has readable status and link text', () => {
    for (const color of [p.primary, p.danger, p.success, p.warning]) {
      expect(contrast(color, p.surface)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('keeps text readable on the tinted surfaces and the page background too', () => {
    for (const bg of [p.background, p.surface, p.surfaceAlt]) {
      for (const fg of [p.text, p.textSecondary, p.primary, p.danger, p.success, p.warning]) {
        expect(contrast(fg, bg)).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it('has readable text on the muscle colors', () => {
    expect(contrast(p.onMuscle, p.musclePrimary)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(p.onMuscle, p.muscleSecondary)).toBeGreaterThanOrEqual(4.5);
  });

  it('draws form control outlines at 3:1 or better (WCAG 1.4.11)', () => {
    for (const bg of [p.background, p.surface, p.surfaceAlt]) {
      expect(contrast(p.borderStrong, bg)).toBeGreaterThanOrEqual(3);
    }
  });
});

it('keeps touch targets at least 44pt and spacing ascending', () => {
  expect(minTouchTarget).toBeGreaterThanOrEqual(44);
  expect(compactTouchTarget).toBeGreaterThanOrEqual(44);
  const values = Object.values(spacing);
  expect([...values].sort((a, b) => a - b)).toEqual(values);
});
