import legal from '@/content/legal.json';

export interface LegalSection {
  title: string;
  body: string;
}

export interface LegalDocument {
  title: string;
  intro: string;
  sections: LegalSection[];
}

/**
 * The Privacy Policy and Terms of Service. One source (`src/content/legal.json`)
 * feeds both the in-app screens and the hosted pages the app stores require
 * (`npm run build:legal`). Have the text reviewed before release.
 */
export const LEGAL_UPDATED: string = legal.updated;
export const PRIVACY: LegalDocument = legal.privacy;
export const TERMS: LegalDocument = legal.terms;
