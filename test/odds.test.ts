import assert from 'node:assert/strict'
import { test } from 'node:test'
import { both, budget, chance, copies, cost, featured, FRESH, next, rate, type Dist } from '../shared/odds.ts'
import { RATES, type Rule } from '../shared/rates.ts'

const { character, lightCone } = RATES
const near = (a: number, b: number, by: number, what = '') => assert.ok(Math.abs(a - b) <= by, `${what} ${a} should be ${b}`)
const mean = (d: Dist) => d.reduce((sum, p, n) => sum + p * n, 0)
const total = (d: Dist) => d.reduce((a, b) => a + b, 0)

test('our numbers meet the published averages, although the rise itself is not published', () => {
  near(1 / mean(next(character, 0)), character.average, 0.0001)
  near(1 / mean(next(lightCone, 0)), lightCone.average, 0.0001)
})

test('a small example, worked out by hand', () => {
  // three pulls at most, one in two each time, one in two is the featured one
  const r: Rule = { base: 0.5, hard: 3, average: 0, featured: 0.5, soft: { from: 99, step: 0 } }
  assert.deepEqual(next(r, 0), [0, 0.5, 0.25, 0.25])
  assert.deepEqual(next(r, 2), [0, 1])
  // at once: .25, .125, .125; after a miss: half of (.5, .25, .25) twice in a row
  assert.deepEqual(featured(r, FRESH), [0, 0.25, 0.25, 0.25, 0.15625, 0.0625, 0.03125])
  assert.deepEqual(both([0, 1], [0, 0.5, 0.5]), [0, 0, 0.5, 0.5])
})

test('the guarantees hold: 90 and 180 pulls for a character, 80 and 160 for a light cone', () => {
  for (const [r, one] of [[character, 90], [lightCone, 80]] as const) {
    assert.equal(rate(r, one), 1)
    assert.equal(cost(featured(r, { pity: 0, guaranteed: true })).worst, one)
    assert.equal(cost(featured(r, FRESH)).worst, 2 * one)
    assert.equal(cost(featured(r, { pity: 30, guaranteed: false })).worst, 2 * one - 30)
    assert.equal(cost(copies(r, FRESH, 3)).worst, 6 * one)
    // the last pull before the guarantee, and a counter that was typed in too high
    for (const pity of [one - 1, one, 200]) assert.deepEqual(next(r, pity), [0, 1])
  }
})

test('every distribution adds up to one, and more pulls never lower the chance', () => {
  for (const pity of [0, 1, 40, 73, 74, 89]) for (const guaranteed of [true, false]) for (const n of [1, 2]) {
    const d = copies(character, { pity, guaranteed }, n)
    near(total(d), 1, 1e-9)
    let last = -1
    for (let i = 0; i < d.length; i++) { const c = chance(d, i); assert.ok(c >= last); last = c }
  }
  assert.equal(chance([0, 0.5, 0.5], 0), 0)
  assert.equal(chance([0, 0.5, 0.5], 1.9), 0.5)
  assert.equal(chance([0, 0.5, 0.5], 99), 1)
  assert.equal(chance([0, 1], -3), 0)
})

test('after the first copy the pity and the guarantee are gone', () => {
  const state = { pity: 70, guaranteed: true }
  near(mean(copies(character, state, 2)), mean(featured(character, state)) + mean(featured(character, FRESH)), 1e-6)
})

test('simulated pulls agree: a character from pity 30 and then the light cone', () => {
  // a small generator with a fixed start, so the test always sees the same luck
  let s = 42
  const random = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
  const play = (r: Rule, pity: number) => {
    let pulls = 0, sure = false
    for (;;) {
      pulls++
      if (random() >= rate(r, ++pity)) continue
      if (sure || random() < r.featured) return pulls
      pity = 0
      sure = true
    }
  }
  const tries = 200_000, budgets = [60, 120, 180, 240]
  const hits = budgets.map(() => 0)
  for (let i = 0; i < tries; i++) { const n = play(character, 30) + play(lightCone, 0); budgets.forEach((b, k) => { if (n <= b) hits[k]++ }) }
  const d = both(featured(character, { pity: 30, guaranteed: false }), featured(lightCone, FRESH))
  budgets.forEach((b, k) => near(hits[k] / tries, chance(d, b), 0.004, `${b} pulls:`))
})

test('jades, passes and income become pulls', () => {
  const day = 86_400_000
  assert.deepEqual(budget({ jades: 1600, passes: 5, income: 0 }, 0, 42 * day), { now: 15, then: 15 })
  assert.deepEqual(budget({ jades: 159, passes: 0, income: 9600 }, 0, 21 * day), { now: 0, then: 30 })
  assert.deepEqual(budget({ jades: 1600, passes: 0, income: 9600 }, 5 * day, 0), { now: 10, then: 10 })
  assert.deepEqual(budget({ jades: 1600, passes: 0, income: 9600 }, 0, null), { now: 10, then: 10 })
})
