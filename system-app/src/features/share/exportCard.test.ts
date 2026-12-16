import { Asset, requestPermissionsAsync } from 'expo-media-library';
import * as Sharing from 'expo-sharing';
import { captureRef } from 'react-native-view-shot';

import { DEFAULT_CARD_OPTIONS, type CardOptions } from './cardData';
import { renderCard, saveCard, shareCard } from './exportCard';

jest.mock('react-native-view-shot', () => ({ captureRef: jest.fn() }));
jest.mock('expo-sharing', () => ({ isAvailableAsync: jest.fn(), shareAsync: jest.fn() }));
jest.mock('expo-media-library', () => ({
  requestPermissionsAsync: jest.fn(),
  Asset: { create: jest.fn() },
}));

const capture = jest.mocked(captureRef);
const sharing = jest.mocked(Sharing);
const permission = jest.mocked(requestPermissionsAsync);
const create = jest.mocked(Asset.create);
const target = { current: null };

const options = (patch: Partial<CardOptions> = {}): CardOptions => ({
  ...DEFAULT_CARD_OPTIONS,
  ...patch,
});

beforeEach(() => {
  jest.clearAllMocks();
  capture.mockResolvedValue('file:///card.png');
  sharing.isAvailableAsync.mockResolvedValue(true);
});

describe('renderCard', () => {
  it('draws a 1080 px wide picture in the height of the chosen shape', async () => {
    await renderCard(target, options({ shape: 'story' }));
    expect(capture).toHaveBeenLastCalledWith(
      target,
      expect.objectContaining({ width: 1080, height: 1920, format: 'png' }),
    );
    await renderCard(target, options({ shape: 'post' }));
    expect(capture).toHaveBeenLastCalledWith(target, expect.objectContaining({ height: 1350 }));
    await renderCard(target, options({ shape: 'square' }));
    expect(capture).toHaveBeenLastCalledWith(target, expect.objectContaining({ height: 1080 }));
  });

  it('uses a JPEG for a photo background and a PNG for everything else', async () => {
    const photo = await renderCard(target, options({ background: 'photo' }));
    expect(photo).toMatchObject({ format: 'jpg', mimeType: 'image/jpeg' });
    const sticker = await renderCard(target, options({ background: 'photo', sticker: true }));
    expect(sticker).toMatchObject({ format: 'png', mimeType: 'image/png' });
    const flat = await renderCard(target, options({ background: 'lime' }));
    expect(flat.format).toBe('png');
  });
});

describe('shareCard', () => {
  it('hands the picture to the share sheet', async () => {
    expect(await shareCard(target, options())).toBe('done');
    expect(sharing.shareAsync).toHaveBeenCalledWith(
      'file:///card.png',
      expect.objectContaining({ mimeType: 'image/png' }),
    );
  });

  it('says so when sharing is not available', async () => {
    sharing.isAvailableAsync.mockResolvedValue(false);
    expect(await shareCard(target, options())).toBe('unavailable');
    expect(sharing.shareAsync).not.toHaveBeenCalled();
  });

  it('reports a failure instead of throwing', async () => {
    capture.mockRejectedValueOnce(new Error('capture failed'));
    expect(await shareCard(target, options())).toBe('failed');
    sharing.shareAsync.mockRejectedValueOnce(new Error('share failed'));
    expect(await shareCard(target, options())).toBe('failed');
  });
});

describe('saveCard', () => {
  it('asks for write-only access, then adds the picture to the photos', async () => {
    permission.mockResolvedValue({ granted: true } as never);
    expect(await saveCard(target, options())).toBe('done');
    expect(permission).toHaveBeenCalledWith(true);
    expect(create).toHaveBeenCalledWith('file:///card.png');
  });

  it('draws nothing when the user says no', async () => {
    permission.mockResolvedValue({ granted: false } as never);
    expect(await saveCard(target, options())).toBe('denied');
    expect(capture).not.toHaveBeenCalled();
    expect(create).not.toHaveBeenCalled();
  });

  it('reports a failure instead of throwing', async () => {
    permission.mockResolvedValue({ granted: true } as never);
    create.mockRejectedValueOnce(new Error('disk full'));
    expect(await saveCard(target, options())).toBe('failed');
  });
});
