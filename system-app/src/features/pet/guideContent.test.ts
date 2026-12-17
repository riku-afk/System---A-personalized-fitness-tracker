import { guideCards, itemDetails, nextHint } from './guideContent';
import { getItem } from './items';
import { newPet } from './pet';

const seen = (over = {}) => ({ ...newPet('Mochi', 1), guideSeen: true, ...over });

describe('guideCards', () => {
  it('has the five cards, in order, naming Pip', () => {
    const cards = guideCards('Mochi');
    expect(cards.map((c) => c.id)).toEqual(['meet', 'moods', 'coins', 'shop', 'grow']);
    expect(cards[0].title).toBe('Meet Mochi');
    expect(cards.every((c) => c.body.length > 0)).toBe(true);
  });

  it('explains what coins are for and the one reward a day', () => {
    const coins = guideCards('Pip')[2].body.join(' ');
    expect(coins).toContain('Wardrobe');
    expect(coins).toMatch(/only for Pip/);
    expect(coins).toMatch(/first workout of each day/);
  });

  it('gives the levels of every stage', () => {
    expect(guideCards('Pip')[4].body[0]).toMatch(
      /baby from level 1, child from level 5, teen from level 10, adult from level 20/,
    );
  });
});

describe('itemDetails', () => {
  it('says what, how and how long to wait', () => {
    expect(itemDetails(getItem('oats'))).toMatchObject({
      what: expect.stringContaining('Fills 50'),
      wait: null,
    });
    expect(itemDetails(getItem('ball')).wait).toBe('You can use it again after 4 hours.');
    expect(itemDetails(getItem('brush')).wait).toBe('You can use it again after 2 hours.');
  });
});

describe('nextHint', () => {
  it('waits until the walkthrough has been seen', () => {
    expect(nextHint(newPet('Pip', 1), 'hungry', 50)).toBeNull();
  });

  it('points a hungry Pip at the food, and a sad one at play', () => {
    expect(nextHint(seen(), 'hungry', 50)?.id).toBe('hungry');
    expect(nextHint(seen(), 'sad', 50)?.id).toBe('sad');
  });

  it('shows each hint once', () => {
    expect(nextHint(seen({ hints: ['hungry'] }), 'hungry', 50)?.id).toBe('spend');
    expect(nextHint(seen({ hints: ['hungry', 'spend'] }), 'hungry', 50)).toBeNull();
  });

  it('suggests how to earn coins when there are none, and the shop when there are some', () => {
    expect(nextHint(seen(), 'neutral', 0)?.id).toBe('earn');
    expect(nextHint(seen(), 'neutral', 20)?.id).toBe('spend');
  });
});
