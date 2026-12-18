/** Sound effects. Names are what `playSfx` takes. */
export const sfxFiles = {
  'pip-tap': require('./pip-tap.mp3'),
  'pip-happy': require('./pip-happy.mp3'),
  'pip-hungry': require('./pip-hungry.mp3'),
  'pip-sad': require('./pip-sad.mp3'),
  feed: require('./feed.mp3'),
  play: require('./play.mp3'),
  care: require('./care.mp3'),
  coin: require('./coin.mp3'),
  pickup: require('./pickup.mp3'),
  drop: require('./drop.mp3'),
  'level-up': require('./level-up.mp3'),
  grow: require('./grow.mp3'),
} as const;

export type SfxName = keyof typeof sfxFiles;
