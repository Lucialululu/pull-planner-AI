/**
 * The rules of pulling, in one place, each with where it was read. Change them
 * here when the game changes; everything else calculates from them.
 */
export type Rule = {
  /** chance of a 5-star on an ordinary pull */
  base: number
  /** the pull that always gives a 5-star */
  hard: number
  /** published average including that guarantee; the tests compare our numbers with it */
  average: number
  /** chance that a 5-star is the featured one, when it is not guaranteed */
  featured: number
  /** NOT published, only measured by players: from this pull on, the chance rises by `step` each time */
  soft: { from: number; step: number }
}

export const RATES: { read: string; jadesPerPass: number; versionDays: number; character: Rule; lightCone: Rule } = {
  read: '2026-12-26',
  jadesPerPass: 160,
  /** the last versions began on 28 September, 11 November and 23 December 2026 */
  versionDays: 42,
  character: { base: 0.006, hard: 90, average: 0.016, featured: 0.5, soft: { from: 74, step: 0.06 } },
  lightCone: { base: 0.008, hard: 80, average: 0.0187, featured: 0.75, soft: { from: 66, step: 0.07 } },
}

/** `official` pages are by the makers of the game. The percentages stand in the game itself, under Warp, View Details; the wiki repeats them. */
export const RATE_SOURCES = [
  { name: 'Version 4.8 event warps', url: 'https://www.hoyolab.com/article/47904098', says: 'which banners share a counter, and that Ellen and Astra Yao use the normal one' },
  { name: 'Fate collaboration warps', url: 'https://www.hoyolab.com/article/45712242', says: 'that this collaboration has counters of its own' },
  { name: 'Wiki, character warps', url: 'https://honkai-star-rail.fandom.com/wiki/Character_Event_Warp', says: '0.6%, 1.6% on average, 90 pulls, 50%' },
  { name: 'Wiki, light cone warps', url: 'https://honkai-star-rail.fandom.com/wiki/Light_Cone_Event_Warp', says: '0.8%, 1.87% on average, 80 pulls, 75%' },
  { name: 'GachaWiki', url: 'https://gachawiki.com/honkai-star-rail/wiki/warps', says: 'that players measured a rise near pull 74; the exact step is our estimate, chosen to meet the published average' },
] as const

/** Collaborations that are known to be one or the other. For any other one, the banner itself has to say so. */
export const FATE = ['Saber', 'Archer', 'Rin Tohsaka', 'Gilgamesh', 'A Thankless Coronation', 'The Hell Where Ideals Burn', 'Flickering Stars', 'I Am As You Behold']
export const NORMAL_COUNTER = ['Ellen', 'Astra Yao', 'No Shifts on Rainy Days', 'Shine Bright Like Her']
/** Signature light cones that share their dates with others and are not in the game data yet: the 4.8 notice gives their paths. */
export const SIGNATURES: Record<string, string> = { ellen: 'No Shifts on Rainy Days', 'astra-yao': 'Shine Bright Like Her' }
