import { useSoundStore } from '@/store/sound';

import { playSfx, resetSfxForTests, sfxForItem, sfxForMood } from './sfx';

const mockPlayer = { volume: 1, seekTo: jest.fn(), play: jest.fn() };
const mockCreate = jest.fn(() => mockPlayer);
const mockSetMode = jest.fn();

jest.mock('expo-audio', () => ({
  createAudioPlayer: (...args: unknown[]) => (mockCreate as (...a: unknown[]) => unknown)(...args),
  setAudioModeAsync: (...args: unknown[]) => mockSetMode(...args),
}));

beforeEach(() => {
  resetSfxForTests();
  useSoundStore.setState({ enabled: true });
  mockPlayer.volume = 1;
  mockPlayer.seekTo.mockReset().mockResolvedValue(undefined);
  mockPlayer.play.mockReset();
  mockCreate.mockClear();
  mockSetMode.mockReset().mockResolvedValue(undefined);
});

describe('playSfx', () => {
  it('plays the sound from the start', () => {
    playSfx('feed');
    expect(mockCreate).toHaveBeenCalledTimes(1);
    expect(mockPlayer.seekTo).toHaveBeenCalledWith(0);
    expect(mockPlayer.play).toHaveBeenCalledTimes(1);
  });

  it('sets the audio mode once: respect the silent switch, mix with other apps', () => {
    playSfx('feed');
    playSfx('coin');
    expect(mockSetMode).toHaveBeenCalledTimes(1);
    expect(mockSetMode).toHaveBeenCalledWith({
      playsInSilentMode: false,
      interruptionMode: 'mixWithOthers',
    });
  });

  it('keeps one player per sound and restarts it when played again', () => {
    playSfx('pip-tap');
    playSfx('pip-tap');
    expect(mockCreate).toHaveBeenCalledTimes(1);
    expect(mockPlayer.seekTo).toHaveBeenCalledTimes(2);
    expect(mockPlayer.play).toHaveBeenCalledTimes(2);
  });

  it('uses the volume it is given', () => {
    playSfx('coin', { volume: 0.4 });
    expect(mockPlayer.volume).toBe(0.4);
  });

  it('is silent when sound effects are off', () => {
    useSoundStore.setState({ enabled: false });
    playSfx('feed');
    expect(mockCreate).not.toHaveBeenCalled();
    expect(mockPlayer.play).not.toHaveBeenCalled();
  });

  it('never throws when the audio engine fails', () => {
    mockPlayer.play.mockImplementation(() => {
      throw new Error('no audio device');
    });
    expect(() => playSfx('feed')).not.toThrow();
  });
});

describe('which sound goes with what', () => {
  it('gives each kind of item its own sound', () => {
    expect(sfxForItem('food')).toBe('feed');
    expect(sfxForItem('play')).toBe('play');
    expect(sfxForItem('care')).toBe('care');
  });

  it('gives Pip a voice for each mood', () => {
    expect(sfxForMood('happy')).toBe('pip-happy');
    expect(sfxForMood('hungry')).toBe('pip-hungry');
    expect(sfxForMood('sad')).toBe('pip-sad');
    expect(sfxForMood('neutral')).toBe('pip-tap');
  });
});
