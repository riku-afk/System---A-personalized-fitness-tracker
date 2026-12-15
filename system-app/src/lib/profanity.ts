/**
 * Small client-side profanity filter for community text (split names and
 * descriptions). It is a speed bump, not moderation: reports and auto-hide do
 * the real work. Whole words only, so "class" and "assassin" pass.
 */

const BLOCKED = [
  'fuck',
  'fucker',
  'fucking',
  'shit',
  'shitty',
  'bitch',
  'bastard',
  'asshole',
  'dick',
  'cock',
  'pussy',
  'cunt',
  'slut',
  'whore',
  'nigger',
  'nigga',
  'faggot',
  'retard',
  'rape',
  'nazi',
] as const;

const LEET: Record<string, string> = {
  '0': 'o',
  '1': 'i',
  '3': 'e',
  '4': 'a',
  '5': 's',
  '7': 't',
  '@': 'a',
  $: 's',
  '!': 'i',
};

/** Lowercases, maps common look-alike characters and strips separators inside words. */
function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/[013457@$!]/g, (c) => LEET[c] ?? c)
    .replace(/(\w)[.\-_*]+(?=\w)/g, '$1')
    .replace(/(.)\1{2,}/g, '$1$1');
}

const BLOCKED_SET = new Set<string>(BLOCKED);

export function containsProfanity(text: string): boolean {
  const words = normalize(text).split(/[^a-z]+/);
  return words.some((word) => {
    if (BLOCKED_SET.has(word)) return true;
    // "fuuuck" collapses to "fuuck"; also try with doubles reduced to one.
    return BLOCKED_SET.has(word.replace(/(.)\1+/g, '$1'));
  });
}

export const PROFANITY_MESSAGE = 'Please keep this friendly. Remove any offensive words.';
