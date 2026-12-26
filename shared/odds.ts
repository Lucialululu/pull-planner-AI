import { RATES, type Rule } from './rates.ts'
import type { Pulls } from './schema.ts'

/**
 * Exact chances, no simulation. A distribution is a list: the entry at n is the
 * chance that something takes exactly n pulls.
 */
export type Dist = number[]
export type Counter = { pity: number; guaranteed: boolean }
export const FRESH: Counter = { pity: 0, guaranteed: false }

/** Chance of a 5-star on the n-th pull since the last one. */
export const rate = (r: Rule, n: number) => (n >= r.hard ? 1 : Math.min(1, r.base + Math.max(0, n - r.soft.from + 1) * r.soft.step))

/** Pulls until the next 5-star of any kind, after `pity` pulls without one. */
export function next(r: Rule, pity: number): Dist {
  // a counter can never stand higher than one before the guarantee
  const from = Math.min(pity, r.hard - 1)
  const out: Dist = [0]
  let without = 1
  for (let n = from + 1; n <= r.hard; n++) {
    out.push(without * rate(r, n))
    without *= 1 - rate(r, n)
  }
  return out
}

/** Both things, one after the other. */
export function both(a: Dist, b: Dist): Dist {
  const out: Dist = new Array(a.length + b.length - 1).fill(0)
  a.forEach((x, i) => { if (x) b.forEach((y, j) => { out[i + j] += x * y }) })
  return out
}

/** Pulls until the featured 5-star: at once, or after one that is not. */
export function featured(r: Rule, { pity, guaranteed }: Counter): Dist {
  const first = next(r, pity)
  if (guaranteed) return first
  const out = both(first, next(r, 0)).map((p) => p * (1 - r.featured))
  first.forEach((p, n) => { out[n] += p * r.featured })
  return out
}

/** Several copies of the same featured one. After each, the counter starts anew. */
export function copies(r: Rule, from: Counter, count: number): Dist {
  let out: Dist = [1]
  for (let i = 0; i < count; i++) out = both(out, featured(r, i ? FRESH : from))
  return out
}

/** Chance to be done within this many pulls. */
export const chance = (d: Dist, pulls: number) => (pulls >= d.length - 1 ? 1 : Math.min(1, d.slice(0, Math.max(0, Math.floor(pulls)) + 1).reduce((a, b) => a + b, 0)))

/** The fewest pulls that are enough with this chance. */
function enough(d: Dist, share: number) {
  let sum = 0
  for (let n = 0; n < d.length; n++) if ((sum += d[n]) >= share - 1e-9) return n
  return d.length - 1
}
export type Cost = { typical: number; likely: number; worst: number }
/** Half of all tries need at most `typical` pulls, nine of ten at most `likely`, and none more than `worst`. */
export const cost = (d: Dist): Cost => ({ typical: enough(d, 0.5), likely: enough(d, 0.9), worst: d.length - 1 })

/** Pulls I can make with what I have, and with what I will have earned by then. */
export function budget(p: Pick<Pulls, 'jades' | 'passes' | 'income'>, now: number, until: number | null) {
  const days = until === null ? 0 : Math.max(0, until - now) / 86_400_000
  const at = (jades: number) => p.passes + Math.floor(jades / RATES.jadesPerPass)
  return { now: at(p.jades), then: at(p.jades + (p.income * days) / RATES.versionDays) }
}
