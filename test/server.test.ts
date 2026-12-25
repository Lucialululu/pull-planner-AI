import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterEach, beforeEach, test } from 'node:test'
import sharp from 'sharp'
import { createApp } from '../server/app.ts'
import { Game } from '../server/game.ts'
import { Roster } from '../server/roster.ts'
import { ExportFile, type State } from '../shared/schema.ts'

let dir: string
let roster: Roster
let app: ReturnType<typeof createApp>
let config: ConstructorParameters<typeof Game>[0]
const c = (id: string, name: string, path = 'Warrior') => ({ id, name, rarity: 5, path, element: 'Ice', more: 'ignored' })

function start(characters: Record<string, unknown>) {
  writeFileSync(join(dir, 'game/characters.json'), JSON.stringify(characters))
  const game = new Game(config)
  app = createApp({ config, game, roster, serveApp: false })
  return game
}

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'planner-'))
  mkdirSync(join(dir, 'game'))
  config = { port: 0, database: join(dir, 'r.db'), backups: join(dir, 'backups'), game: join(dir, 'game'), art: join(dir, 'art'), ownArt: join(dir, 'own'), notes: resolve('notes') }
  writeFileSync(join(dir, 'game/info.json'), JSON.stringify({ version: '4.7.0', synced: '2026-12-25T00:00:00Z' }))
  writeFileSync(join(dir, 'game/paths.json'), JSON.stringify({ Warrior: { name: 'Destruction' }, Knight: { name: 'Preservation' } }))
  writeFileSync(join(dir, 'game/elements.json'), JSON.stringify({ Ice: { name: 'Ice' } }))
  roster = new Roster(config.database, config.backups)
  start({ 1001: c('1001', 'March 7th'), 8001: c('8001', '{NICKNAME}'), 8002: c('8002', '{NICKNAME}'), 8003: c('8003', '{NICKNAME}', 'Knight'), 8004: c('8004', '{NICKNAME}', 'Knight') })
})
afterEach(() => {
  roster.close()
  rmSync(dir, { recursive: true, force: true })
})

const call = (method: string, path: string, body?: unknown, headers: Record<string, string> = {}) =>
  app.request(`http://127.0.0.1:4173${path}`, { method, headers: { host: '127.0.0.1:4173', ...headers }, body: body === undefined ? undefined : body instanceof Uint8Array ? new Uint8Array(body) : JSON.stringify(body) })
const state = async () => (await (await call('GET', '/api/state')).json()) as State

test('the two Trailblazers of a path become one entry, and missing characters come from the notes', async () => {
  const names = (await state()).characters.map((x) => `${x.id} ${x.name} ${x.path}`)
  assert.deepEqual(names, ['1001 March 7th Destruction', '8001 Trailblazer Destruction', '8003 Trailblazer Preservation', 'ellen Ellen Destruction', 'astra-yao Astra Yao Harmony'])
})

test('a character stays owned after a restart, and details survive a wrong click', async () => {
  await call('PATCH', '/api/roster/1001', { owned: true, eidolon: 2, signature: true, build: 'usable' })
  const added = roster.get('1001').added
  await call('PATCH', '/api/roster/1001', { owned: false })
  await call('PATCH', '/api/roster/1001', { owned: true })
  roster.close()
  roster = new Roster(config.database, config.backups)
  assert.deepEqual(roster.get('1001'), { owned: true, eidolon: 2, signature: true, build: 'usable', added })
})

test('bad changes are refused and nothing is saved', async () => {
  for (const bad of [{ eidolon: 7 }, { eidolon: 1.5 }, { owned: 'yes' }, { build: 'great' }, { surprise: 1 }]) assert.equal((await call('PATCH', '/api/roster/1001', bad)).status, 400)
  assert.equal((await call('PATCH', '/api/roster/9999', { owned: true })).status, 404)
  assert.equal((await call('PUT', '/api/pulls', { jades: -5 })).status, 400)
  assert.deepEqual(roster.all(), {})
})

test('export and import give back the same account, with a backup first', async () => {
  await call('PATCH', '/api/roster/1001', { owned: true, eidolon: 6 })
  await call('PUT', '/api/pulls', { jades: 12000, passes: 14, income: 9000, character: { pity: 33, guaranteed: true }, lightCone: { pity: 5, guaranteed: false } })
  await call('PUT', '/api/settings', { trailblazer: 'b' })
  const file = ExportFile.parse(await (await call('GET', '/api/export')).json())
  await call('PATCH', '/api/roster/8001', { owned: true })
  await call('PATCH', '/api/roster/1001', { owned: false })
  assert.equal((await call('POST', '/api/import', file)).status, 200)
  const { exported: _a, ...now } = roster.export()
  const { exported: _b, ...then } = file
  assert.deepEqual(now, then)
  assert.equal(readdirSync(config.backups).length, 1)
})

test('a damaged import changes nothing', async () => {
  await call('PATCH', '/api/roster/1001', { owned: true })
  const file = roster.export()
  for (const bad of [{ ...file, app: 'other' }, { ...file, format: 2 }, { ...file, roster: { 1001: { owned: true } } }, { ...file, roster: { '../x': file.roster['1001'] } }, []])
    assert.equal((await call('POST', '/api/import', bad)).status, 400)
  assert.equal(roster.get('1001').owned, true)
})

test('a record moves when a character from the notes gets its official ID', async () => {
  await call('PATCH', '/api/roster/ellen', { owned: true, eidolon: 1 })
  const game = start({ 1601: c('1601', 'Ellen') })
  roster.move(game.replaced)
  assert.equal(roster.get('1601').eidolon, 1)
  assert.equal('ellen' in roster.all(), false)
  assert.equal((await state()).characters.filter((x) => x.name === 'Ellen').length, 1)
})

test('other websites and other host names are refused', async () => {
  assert.equal((await call('GET', '/api/state', undefined, { host: 'evil.example' })).status, 403)
  assert.equal((await call('PATCH', '/api/roster/1001', { owned: true }, { origin: 'https://evil.example' })).status, 403)
  assert.equal((await call('GET', '/api/export', undefined, { 'sec-fetch-site': 'cross-site' })).status, 403)
  assert.equal((await call('GET', '/api/state', undefined, { origin: 'http://127.0.0.1:4173', 'sec-fetch-site': 'same-origin' })).status, 200)
})

test('I can add a picture by hand and take it away again', async () => {
  const png = await sharp({ create: { width: 900, height: 1200, channels: 4, background: '#a33' } }).png().toBuffer()
  assert.equal((await call('PUT', '/api/art/ellen', new Uint8Array(png))).status, 200)
  const art = (await state()).characters.find((x) => x.id === 'ellen')!.art!
  const r = await call('GET', art.card)
  assert.equal((await sharp(Buffer.from(await r.arrayBuffer())).metadata()).format, 'webp')
  assert.equal((await call('PUT', '/api/art/ellen', new TextEncoder().encode('not a picture'))).status, 422)
  await call('DELETE', '/api/art/ellen')
  assert.equal((await state()).characters.find((x) => x.id === 'ellen')!.art, null)
})
