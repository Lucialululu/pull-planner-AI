import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterEach, beforeEach, test } from 'node:test'
import sharp from 'sharp'
import { createApp } from '../server/app.ts'
import { Game } from '../server/game.ts'
import { Roster } from '../server/roster.ts'
import { claudeArgs, planOnlyEnv, ClaudeProblem, type Answer, type Ask } from '../server/claude.ts'
import { prompt, propose } from '../server/update.ts'
import { Jobs } from '../server/jobs.ts'
import { moment, NO_FACTS, type Banner, type News } from '../shared/facts.ts'
import { ExportFile, type State } from '../shared/schema.ts'

let dir: string
let roster: Roster
let app: ReturnType<typeof createApp>
let ask: (a: Ask) => Promise<Answer>
let config: ConstructorParameters<typeof Game>[0]
const c = (id: string, name: string, path = 'Warrior') => ({ id, name, rarity: 5, path, element: 'Ice', more: 'ignored' })

function start(characters: Record<string, unknown>) {
  writeFileSync(join(dir, 'game/characters.json'), JSON.stringify(characters))
  const game = new Game(config)
  game.extra = () => roster.facts.playable()
  app = createApp({ config, game, roster, jobs: new Jobs(roster), ask: (a) => ask(a), serveApp: false })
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
  await call('PUT', '/api/pulls', { jades: 12000, passes: 14, income: 9000, character: { pity: 33, guaranteed: true }, lightCone: { pity: 5, guaranteed: false }, fate: { character: { pity: 12, guaranteed: false }, lightCone: { pity: 0, guaranteed: true } } })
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
  for (const bad of [{ ...file, app: 'other' }, { ...file, format: 3 }, { ...file, roster: { 1001: { owned: true } } }, { ...file, roster: { '../x': file.roster['1001'] } }, []])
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

// ---------------------------------------------------------------- banners and news

const PAGE = 'https://news.example/4-8'
const source = (facts: string[], url = PAGE) => ({ url, name: 'News', date: '2026-12-11', facts })
const ellen = { id: null, why: 'new', kind: 'character', featured: ['Ellen'], fourStars: ['Pela'], version: '4.8', start: '2026-12-23', end: '2027-02-01T03:59:00+08:00', collaboration: true, sources: [source(['version', 'start', 'end'])] }
const leak = { id: null, why: 'new', kind: 'leak', title: 'Order of 5.0', summary: 'Someone comes first.', date: '2026-12-14', url: PAGE, source: 'A forum', reliability: 'low', reason: 'No track record.', outcome: 'open', outcomeUrl: null }
const seen = new Set(['news.example/4-8', 'hsr.hoyoverse.com/news/1'])
const now = new Date('2026-12-25T12:00:00Z')
const all = { banner: {}, character: {}, news: {} }

test('a banner becomes a proposal with its times in UTC, and the same one again is no change', () => {
  const r = propose({ banners: [ellen] }, NO_FACTS, seen, now)
  assert.equal(r.changes.length, 1)
  const value = r.changes[0].value as Banner
  assert.equal(value.end, '2027-01-31T19:59:00.000Z')
  assert.equal(value.start, '2026-12-23')
  const facts = { ...all, banner: { [r.changes[0].id]: value } }
  assert.deepEqual(propose({ banners: [ellen] }, facts, seen, now).changes, [])
  const later = propose({ banners: [{ ...ellen, end: '2027-02-03' }] }, facts, seen, now).changes
  assert.deepEqual(later.map((c) => c.id), [r.changes[0].id], 'found again without its id')
})

test('facts without a source that was opened are thrown away', () => {
  const invented = propose({ banners: [{ ...ellen, sources: [source(['version', 'start', 'end'], 'https://news.example/other')] }] }, NO_FACTS, seen, now)
  assert.equal(invented.changes.length, 0)
  assert.match(invented.refused[0].why, /really opened/)
  const partly = propose({ banners: [{ ...ellen, sources: [source(['version', 'start'])] }] }, NO_FACTS, seen, now).changes[0]
  assert.equal((partly.value as Banner).end, null)
  assert.match(partly.why, /want of a source: end/)
  for (const bad of [{ end: '2026-12-01' }, { start: 'soon' }, { featured: [] }]) assert.equal(propose({ banners: [{ ...ellen, ...bad }] }, NO_FACTS, seen, now).changes.length, 0, JSON.stringify(bad))
  assert.equal(propose({ banners: [{ ...ellen, sources: [source(['version', 'start', 'end'], 'javascript:alert(1)')] }] }, NO_FACTS, new Set(['javascript:alert(1)']), now).changes.length, 0)
})

test('leaks never get into Upcoming, and only an announcement settles them', () => {
  const page = 'https://news.example/hsr-leaks'
  const known = new Set([...seen, 'news.example/hsr-leaks'])
  const r = propose({ banners: [{ ...ellen, sources: [source(['version', 'start', 'end'], page)] }], characters: [{ id: null, why: '', name: 'Someone', path: null, element: null, rarity: null, version: null, kit: 'none', notes: [{ text: 'x', url: page }], sources: [source(['name'])] }], news: [{ ...leak, kind: 'official', url: page, reliability: null, reason: null, outcome: null }] }, NO_FACTS, known, now)
  assert.equal(r.changes.length, 0)
  assert.equal(r.refused.length, 3)

  const [open] = propose({ news: [leak] }, NO_FACTS, seen, now).changes
  const facts = { ...all, news: { [open.id]: open.value as News } }
  assert.equal(propose({ news: [{ ...leak, id: open.id, outcome: 'confirmed' }] }, facts, seen, now).changes.length, 0)
  assert.equal(propose({ news: [{ ...leak, id: open.id, kind: 'official', reliability: null, reason: null, outcome: null }] }, facts, seen, now).changes.length, 0)
  const [done] = propose({ news: [{ ...leak, id: open.id, outcome: 'confirmed', outcomeUrl: 'https://hsr.hoyoverse.com/news/1' }] }, facts, seen, now).changes
  assert.equal((done.value as News).outcome, 'confirmed')
})

test('a day begins and ends by the clock of the European server', () => {
  assert.equal(new Date(moment('2027-07-01', 'start')).toISOString(), '2027-06-30T23:00:00.000Z')
  assert.equal(new Date(moment('2027-07-01', 'end')).toISOString(), '2027-07-01T23:00:00.000Z')
})

const settle = async () => { for (let i = 0; i < 50 && (await state()).job.state === 'running'; i++) await new Promise((r) => setTimeout(r, 5)) }

test('an update saves nothing until I accept it, and then makes one backup', async () => {
  ask = async () => ({ value: { banners: [ellen], characters: [{ id: null, why: 'new', name: 'Miyabi', path: 'Destruction', element: 'Ice', rarity: 5, version: '4.8', kit: 'full', notes: [], sources: [source(['path', 'element', 'rarity', 'version'])] }], news: [leak] }, seen })
  assert.equal((await call('POST', '/api/update')).status, 200)
  await settle()
  let s = await state()
  assert.deepEqual(s.facts, NO_FACTS)
  assert.equal(s.review!.changes.length, 3)
  assert.equal((await call('POST', '/api/update')).status, 409, 'the old results come first')
  const key = (type: string) => s.review!.changes.filter((c) => c.type === type).map((c) => `${c.type}/${c.id}`)
  await call('POST', '/api/review', { accept: key('banner'), reject: [] })
  await call('POST', '/api/review', { accept: key('character'), reject: key('news') })
  s = await state()
  assert.deepEqual([Object.keys(s.facts.banner).length, Object.keys(s.facts.character), s.facts.news, s.review], [1, ['miyabi'], {}, null])
  assert.equal(readdirSync(config.backups).length, 1)
})

test('one update at a time, and cancelling leaves nothing behind', async () => {
  let aborted = false
  ask = (a) => new Promise((_, reject) => a.signal.addEventListener('abort', () => { aborted = true; reject(a.signal.reason) }))
  assert.equal((await call('POST', '/api/update')).status, 200)
  assert.equal((await call('POST', '/api/update')).status, 409)
  await call('DELETE', '/api/update')
  assert.equal(aborted, true)
  const s = await state()
  assert.deepEqual([s.job.state, s.review, s.updated], ['idle', null, null])
})

test('a problem with Claude Code is said plainly', async () => {
  ask = async () => { throw new ClaudeProblem('Claude Code is signed out.') }
  await call('POST', '/api/update')
  await settle()
  assert.deepEqual((await state()).job, { kind: 'update', name: 'Looking for news', path: '/update', state: 'failed', message: 'Claude Code is signed out.' })
})

test('Claude gets the web and nothing else, never an API key, and hears nothing about my account', async () => {
  const args = claudeArgs({ model: 'sonnet', system: '', schema: {}, web: true })
  assert.equal(args[args.indexOf('--tools') + 1], 'WebSearch,WebFetch')
  assert.equal(args[args.indexOf('--permission-mode') + 1], 'dontAsk')
  assert.equal(args.includes('--bare'), false)
  const none = claudeArgs({ model: 'sonnet', system: '', schema: {}, web: false })
  assert.equal(none[none.indexOf('--tools') + 1], '')
  assert.equal(none.includes('--allowedTools'), false)
  assert.deepEqual(planOnlyEnv({ PATH: '/bin', ANTHROPIC_API_KEY: 'x', ANTHROPIC_AUTH_TOKEN: 'x', CLAUDE_CODE_USE_BEDROCK: '1', CLAUDE_CONFIG_DIR: '/c' }), { PATH: '/bin', CLAUDE_CONFIG_DIR: '/c' })
  await call('PATCH', '/api/roster/1001', { owned: true })
  await call('PUT', '/api/pulls', { jades: 123456, passes: 0, income: 0, character: { pity: 0, guaranteed: false }, lightCone: { pity: 0, guaranteed: false } })
  let text = ''
  ask = async (a) => { text = a.prompt + a.system; return { value: {}, seen } }
  await call('POST', '/api/update')
  await settle()
  assert.equal(/March 7th|123456|1001/.test(text), false)
  assert.equal(text.includes(prompt(NO_FACTS).slice(0, 40)), true)
})

test('an announced character can be marked once its banner runs, and an old export keeps the news', async () => {
  const value = { name: 'Miyabi', path: 'Destruction', element: 'Ice', rarity: 5, version: '4.8', kit: 'full' as const, notes: [], sources: [source(['name'])] }
  const banner = (start: string) => ({ kind: 'character' as const, featured: ['Miyabi'], fourStars: [], version: '4.8', start, end: null, collaboration: true, counter: null, signatureOf: null, sources: [source(['start'])] })
  const old = roster.export()
  delete old.facts
  roster.facts.replace({ banner: { b: banner('2999-01-01') }, character: { miyabi: value }, news: {} })
  assert.equal((await call('PATCH', '/api/roster/miyabi', { owned: true })).status, 404)
  roster.facts.replace({ banner: { b: banner('2026-01-01') }, character: { miyabi: value }, news: {} })
  assert.equal((await call('PATCH', '/api/roster/miyabi', { owned: true, eidolon: 2 })).status, 200)
  const game = start({ 1700: c('1700', 'Miyabi') })
  assert.equal((await state()).characters.filter((x) => x.name === 'Miyabi').length, 1)
  roster.move(game.replaced)
  assert.equal(roster.get('1700').eidolon, 2)
  await call('POST', '/api/import', old)
  assert.equal(Object.keys((await state()).facts.character).length, 1)
})
