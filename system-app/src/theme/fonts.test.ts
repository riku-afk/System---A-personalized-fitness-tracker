import { FONT_ASSETS, fontFamilies, fontFamilyFor, isMonoFamily } from './fonts';

describe('fontFamilyFor', () => {
  it.each([
    [undefined, 'SchibstedGrotesk_400Regular'],
    ['normal', 'SchibstedGrotesk_400Regular'],
    ['400', 'SchibstedGrotesk_400Regular'],
    ['500', 'SchibstedGrotesk_500Medium'],
    ['600', 'SchibstedGrotesk_600SemiBold'],
    ['700', 'SchibstedGrotesk_700Bold'],
    ['bold', 'SchibstedGrotesk_700Bold'],
    [700, 'SchibstedGrotesk_700Bold'],
    ['800', 'SchibstedGrotesk_800ExtraBold'],
    ['900', 'SchibstedGrotesk_800ExtraBold'],
    ['300', 'SchibstedGrotesk_400Regular'],
  ])('maps weight %s to %s', (weight, family) => {
    expect(fontFamilyFor(weight)).toBe(family);
  });

  it('falls back to regular for a weight it cannot read', () => {
    expect(fontFamilyFor('heavy')).toBe('SchibstedGrotesk_400Regular');
  });
});

describe('fonts', () => {
  it('has a loadable file for every family the app names', () => {
    for (const family of Object.values(fontFamilies)) expect(FONT_ASSETS).toHaveProperty(family);
  });

  it('knows which families are monospace', () => {
    expect(isMonoFamily(fontFamilies.mono)).toBe(true);
    expect(isMonoFamily(fontFamilies.monoBold)).toBe(true);
    expect(isMonoFamily(fontFamilies.bold)).toBe(false);
    expect(isMonoFamily(undefined)).toBe(false);
  });
});
