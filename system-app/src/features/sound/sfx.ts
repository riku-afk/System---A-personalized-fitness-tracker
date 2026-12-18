import { Platform } from 'react-native';

import { sfxFiles, type SfxName } from '../../../assets/system/sfx';
import { useSoundStore } from '@/store/sound';

/**
 * Short sound effects for Pip and rewards, through expo-audio. Like the notifications module,
 * expo-audio is loaded on demand: on web, in tests, or in a development build made before it
 * was added, `playSfx` quietly does nothing instead of crashing the app.
 */

type AudioModule = typeof import('expo-audio');
type Player = ReturnType<AudioModule['createAudioPlayer']>;

let audio: AudioModule | null | undefined;
let modeSet = false;
const players = new Map<SfxName, Player>();

function load(): AudioModule | null {
  if (Platform.OS === 'web') return null;
  if (audio !== undefined) return audio;
  try {
    // A lazy require, not a top-level import, so a build without the native module still starts.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    audio = require('expo-audio') as AudioModule;
  } catch {
    audio = null;
  }
  return audio;
}

/** Test hook: forget the module and every player. */
export function resetSfxForTests(): void {
  audio = undefined;
  modeSet = false;
  players.clear();
}

/** Plays a sound from the start. Does nothing when sound is off, and never throws. */
export function playSfx(name: SfxName, options: { volume?: number } = {}): void {
  if (!useSoundStore.getState().enabled) return;
  const module = load();
  if (!module) return;
  try {
    if (!modeSet) {
      modeSet = true;
      // Effects respect the silent switch and never stop what else the user is listening to.
      void module
        .setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers' })
        .catch(() => undefined);
    }
    let player = players.get(name);
    if (!player) {
      player = module.createAudioPlayer(sfxFiles[name]);
      players.set(name, player);
    }
    player.volume = options.volume ?? 1;
    // Played again while still sounding (a quick second tap): start over.
    void player.seekTo(0).catch(() => undefined);
    player.play();
  } catch {
    // A sound is a nicety; failing to play one must not break the screen.
  }
}

/** The sound that goes with an item being given to Pip. */
export function sfxForItem(kind: 'food' | 'play' | 'care'): SfxName {
  return kind === 'food' ? 'feed' : kind;
}

/** Pip's voice for a mood: a squeak when it has nothing special to say. */
export function sfxForMood(mood: 'happy' | 'neutral' | 'hungry' | 'sad'): SfxName {
  if (mood === 'happy') return 'pip-happy';
  if (mood === 'hungry') return 'pip-hungry';
  if (mood === 'sad') return 'pip-sad';
  return 'pip-tap';
}
