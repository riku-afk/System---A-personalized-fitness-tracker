import { containsProfanity } from './profanity';

describe('containsProfanity', () => {
  it.each([
    'What the fuck',
    'SHIT split',
    'you bitch',
    'my d1ck day',
    'f.u.c.k',
    'sh!t',
    'fuuuuck',
  ])('flags "%s"', (text) => {
    expect(containsProfanity(text)).toBe(true);
  });

  it.each([
    'Push Pull Legs',
    'Upper / Lower',
    'Classic assassin class',
    'Scunthorpe cocktail',
    'Bench press 5x5',
    'Dickinson arm day',
    '',
  ])('lets "%s" through', (text) => {
    expect(containsProfanity(text)).toBe(false);
  });
});
