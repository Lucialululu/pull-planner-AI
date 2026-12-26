import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterEach, beforeEach, test } from 'node:test'
import type { Ask } from '../server/claude.ts'
import type { Config } from '../server/config.ts'
import { hsr } from '../server/hsr.ts'
import { Roster } from '../server/roster.ts'

let dir: string
let config: Config
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'hsr-'))
  mkdirSync(join(dir, 'game'))
  const write = (name: string, value: unknown) => writeFileSync(join(dir, 'game', name), JSON.stringify(value))
  const c = (id: string, name: string, path = 'Warlock') => ({ id, name, rarity: 5, path, element: 'Ice' })
  write('info.json', { version: '4.7.0', synced: '2026-12-25T00:00:00Z' })
  write('paths.json', { Warlock: { name: 'Nihility' }, Rogue: { name: 'The Hunt' } })
  write('elements.json', { Ice: { name: 'Ice' } })
  write('characters.json', { 1005: c('1005', 'Kafka'), 1002: c('1002', 'Dan Heng'), 1414: c('1414', 'Dan Heng • Permansor Terrae'), 8001: c('8001', '{NICKNAME}'), 8003: c('8003', '{NICKNAME}', 'Rogue') })
  config = { port: 0, database: join(dir, 'r.db'), backups: join(dir, 'b'), game: join(dir, 'game'), art: join(dir, 'art'), ownArt: join(dir, 'own'), notes: resolve('notes') }
})
afterEach(() => rmSync(dir, { recursive: true, force: true }))

const never = async (): Promise<never> => assert.fail('Claude was asked')
async function run(line: string | string[], ask: (a: Ask) => Promise<{ value: unknown; seen: Set<string> }> = never, stop?: AbortSignal) {
  const out: string[] = []
  const code = await hsr(typeof line !== 'string' ? line : line ? line.split(' ') : [], (l) => out.push(l), config, ask, stop)
  return { code, text: out.join('\n') }
}
const account = <T>(read: (r: Roster) => T) => { const r = new Roster(config.database, config.backups); try { return read(r) } finally { r.close() } }

test('characters are marked by name, with details, and nothing is guessed', async () => {
  assert.match((await run('own kafka e2 signature usable')).text, /Kafka.*mine at E2 with signature, usable/)
  assert.equal((await run('own Dan Heng')).code, 0)
  assert.equal((await run('own permansor')).code, 0)
  const two = await run('own trailblazer')
  assert.equal(two.code, 1)
  assert.match(two.text, /8001 {2}Trailblazer, Nihility\n {2}8003 {2}Trailblazer, The Hunt/)
  assert.equal((await run('own trailblazer hunt')).code, 0)
  for (const bad of ['own', 'own e2', 'own nobody', 'own kafka e7', 'unown', 'dance']) assert.equal((await run(bad)).code, 1, bad)
  assert.deepEqual(account((r) => Object.keys(r.all()).sort()), ['1002', '1005', '1414', '8003'])
  await run('unown kafka')
  assert.deepEqual(account((r) => [r.get('1005').owned, r.get('1005').eidolon]), [false, 2])
})

test('help touches nothing', async () => {
  assert.match((await run('')).text, /own <name>/)
  assert.equal(existsSync(config.database), false)
})

test('pulls change one by one, or not at all', async () => {
  assert.equal((await run('pulls jades 12000 pity 40 guaranteed yes fate-cone-pity 7')).code, 0)
  const now = account((r) => r.pulls)
  assert.deepEqual([now.jades, now.character, now.fate.lightCone.pity], [12000, { pity: 40, guaranteed: true }, 7])
  for (const bad of ['jades', 'jades 12.5', 'jades -1', 'pity 90', 'guaranteed maybe', 'toString 3', 'passes 5 pity 999']) assert.equal((await run(`pulls ${bad}`)).code, 1, bad)
  assert.deepEqual(account((r) => r.pulls), now)
})

test('news waits for my answer, and only what I accept is saved', async () => {
  const banner = (name: string) => ({ id: name.toLowerCase(), why: 'Announced.', kind: 'character', featured: [name], fourStars: [], version: '4.8', start: '2026-12-20', end: null, collaboration: false, sources: [{ url: 'https://news.example/x', name: 'News', date: null, facts: ['version', 'start'] }] })
  const ask = async () => ({ value: { banners: [banner('Ellen'), banner('Miyabi')], characters: [], news: [], remove: [] }, seen: new Set(['news.example/x']) })
  const found = await run('update', ask)
  assert.match(found.text, /1\. New banner: Ellen {2}\[(banner\/\S+)\][\s\S]*Nothing of this is saved yet/)
  assert.equal(account((r) => Object.keys(r.facts.all().banner).length), 0)
  assert.equal((await run('update', ask)).code, 1)
  assert.equal((await run('accept 1 9')).code, 1)
  assert.equal(account((r) => Object.keys(r.facts.all().banner).length), 0)
  assert.equal((await run('accept 1')).code, 0)
  assert.equal(readdirSync(config.backups).length, 1)
  await run('reject all')
  assert.deepEqual(account((r) => [Object.values(r.facts.all().banner).map((b) => b.featured[0]), r.facts.review]), [['Ellen'], null])
  assert.match((await run('upcoming')).text, /Characters: Ellen/)
  assert.match((await run('odds ellen')).text, /Ellen at E0: 0% now \(0 pulls\)/)
  // the abilities were never downloaded here
  assert.match((await run('analyse ellen')).text, /npm run sync/)
})

test('stopping it saves nothing and leaves Claude free for the next one', async () => {
  const stop = new AbortController()
  const ask = (a: Ask) => new Promise<never>((_, no) => { a.signal.addEventListener('abort', () => no(a.signal.reason)); setTimeout(() => stop.abort(), 20) })
  const r = await run('update', ask, stop.signal)
  assert.deepEqual([r.code, /Cancelled/.test(r.text)], [1, true])
  assert.match((await run('update', async () => ({ value: { banners: [], characters: [], news: [], remove: [] }, seen: new Set() }))).text, /Nothing new/)
})

test('teams take anyone, once each, and are changed by their name', async () => {
  await run('own kafka')
  assert.match((await run(['team', 'Slow burn', 'kafka, dan heng', 'premium'])).text, /Added\. Slow burn \(premium\): Kafka, Dan Heng \(not owned yet\)/)
  assert.match((await run(['team', 'slow burn', 'kafka, permansor'])).text, /Changed\. Slow burn \(premium\): Kafka, Dan Heng • Permansor Terrae/)
  for (const bad of [['team', 'X'], ['team', 'X', 'kafka, kafka'], ['team', 'X', 'nobody'], ['team', 'X', 'kafka', 'best'], ['unteam', 'X']]) assert.equal((await run(bad)).code, 1, bad.join(' '))
  assert.equal(account((r) => r.teams.all().length), 1)
  await run(['unteam', 'Slow burn'])
  assert.equal(account((r) => r.teams.all().length), 0)
})
