export const petArt = {
  baby: {
    neutral: require('./baby/neutral.png'),
    happy: require('./baby/happy.png'),
    hungry: require('./baby/hungry.png'),
    sad: require('./baby/sad.png'),
  },
  child: {
    neutral: require('./child/neutral.png'),
    happy: require('./child/happy.png'),
    hungry: require('./child/hungry.png'),
    sad: require('./child/sad.png'),
  },
  teen: {
    neutral: require('./teen/neutral.png'),
    happy: require('./teen/happy.png'),
    hungry: require('./teen/hungry.png'),
    sad: require('./teen/sad.png'),
  },
  adult: {
    neutral: require('./adult/neutral.png'),
    happy: require('./adult/happy.png'),
    hungry: require('./adult/hungry.png'),
    sad: require('./adult/sad.png'),
  },
  items: {
    pear: require('./items/pear.png'),
    blueberries: require('./items/blueberries.png'),
    oats: require('./items/oats.png'),
    ball: require('./items/ball.png'),
    brush: require('./items/brush.png'),
    towel: require('./items/towel.png'),
  },
  currency: {
    coin: require('./coin.png'),
  },
} as const

export type PetStage = 'baby' | 'child' | 'teen' | 'adult'
export type PetMood = keyof typeof petArt.baby

export function petArtLabel(name: string, stage: PetStage, mood: PetMood) {
  return `${name}, ${stage}, feeling ${mood}`
}

export const itemLabels = {
  "pear": "Pear",
  "blueberries": "Blueberries",
  "oats": "Oat bowl",
  "ball": "Play ball",
  "brush": "Shell brush",
  "towel": "Gym towel",
  "coin": "Pip coin"
} as const
