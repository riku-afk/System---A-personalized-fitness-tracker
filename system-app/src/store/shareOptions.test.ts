import { DEFAULT_CARD_OPTIONS } from '@/features/share/cardData';

import { parseCardOptions, useShareOptionsStore } from './shareOptions';

beforeEach(() => useShareOptionsStore.setState({ options: DEFAULT_CARD_OPTIONS }));

describe('parseCardOptions', () => {
  it('falls back to the defaults for nothing or for rubbish', () => {
    expect(parseCardOptions(undefined)).toEqual(DEFAULT_CARD_OPTIONS);
    expect(parseCardOptions('x')).toEqual(DEFAULT_CARD_OPTIONS);
    expect(
      parseCardOptions({ template: 'wild', shape: 3, background: {}, sticker: 'yes', show: 7 }),
    ).toEqual(DEFAULT_CARD_OPTIONS);
  });

  it('keeps valid choices and ignores unknown fields', () => {
    const parsed = parseCardOptions({
      template: 'muscles',
      shape: 'square',
      background: 'lime',
      sticker: true,
      show: { volume: false, username: true, mystery: true },
    });
    expect(parsed).toMatchObject({
      template: 'muscles',
      shape: 'square',
      background: 'lime',
      sticker: true,
    });
    expect(parsed.show.volume).toBe(false);
    expect(parsed.show.username).toBe(true);
    expect(parsed.show.sets).toBe(true);
    expect(parsed.show).not.toHaveProperty('mystery');
  });

  it('never restores the photo background, because the picture is not kept', () => {
    expect(parseCardOptions({ background: 'photo' }).background).toBe('dark');
  });
});

describe('defaults', () => {
  it('starts on the Minimal layout', () => {
    expect(DEFAULT_CARD_OPTIONS.template).toBe('minimal');
    expect(parseCardOptions({}).template).toBe('minimal');
  });
});

describe('useShareOptionsStore', () => {
  it('changes one option or one field at a time', () => {
    useShareOptionsStore.getState().setOption('template', 'minimal');
    useShareOptionsStore.getState().setField('username', true);
    const { options } = useShareOptionsStore.getState();
    expect(options.template).toBe('minimal');
    expect(options.show.username).toBe(true);
    expect(options.show.duration).toBe(true);
    expect(options.shape).toBe('story');
  });
});
