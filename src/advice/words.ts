/** Words and numbers of the advice, the same in the page and on the command line. */
export const VERDICT = { pull: 'Pull', pull_if_liked: 'Pull if you like them', skip: 'Skip' }
export const CHANGED = { roster: 'your characters', pulls: 'your pulls', character: 'what is known about them', banners: 'the banners', teams: 'your teams' }
export const EFFECT = { completes: 'This completes it', step: 'One step closer', better: 'This would make it better' }
/** Never "100%" or "0%" for something that is not certain. */
export const percent = (n: number) => (n >= 1 ? '100%' : n <= 0 ? '0%' : n > 0.99 ? '>99%' : n < 0.01 ? '<1%' : `${Math.round(n * 100)}%`)
export const many = (n: number) => `${n} ${n === 1 ? 'pull' : 'pulls'}`
