import { render, screen } from '@testing-library/react-native';

import PrivacyScreen from '@/app/privacy';
import TermsScreen from '@/app/terms';
import { LEGAL_UPDATED, PRIVACY, TERMS } from '@/lib/legal';

describe('legal content', () => {
  it.each([
    ['privacy', PRIVACY],
    ['terms', TERMS],
  ])('has titled, non-empty %s sections with unique titles', (_name, doc) => {
    expect(doc.sections.length).toBeGreaterThan(3);
    for (const section of doc.sections) {
      expect(section.title.trim()).not.toBe('');
      expect(section.body.trim()).not.toBe('');
    }
    expect(new Set(doc.sections.map((s) => s.title)).size).toBe(doc.sections.length);
  });

  it('has a valid last-updated date', () => {
    expect(LEGAL_UPDATED).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('covers the points the stores and RA 10173 look for', () => {
    const privacy = PRIVACY.sections.map((s) => `${s.title} ${s.body}`).join(' ');
    for (const word of ['collect', 'RA 10173', 'delete', '13', 'Firebase']) {
      expect(privacy).toContain(word);
    }
  });
});

describe('legal screens', () => {
  it('show the privacy policy with its date and sections', async () => {
    await render(<PrivacyScreen />);
    expect(screen.getByRole('header', { name: 'Privacy Policy' })).toBeTruthy();
    expect(screen.getByText(`Last updated ${LEGAL_UPDATED}`)).toBeTruthy();
    for (const section of PRIVACY.sections) {
      expect(screen.getByText(section.title)).toBeTruthy();
    }
  });

  it('show the terms of service', async () => {
    await render(<TermsScreen />);
    expect(screen.getByRole('header', { name: 'Terms of Service' })).toBeTruthy();
    for (const section of TERMS.sections) {
      expect(screen.getByText(section.title)).toBeTruthy();
    }
  });
});
