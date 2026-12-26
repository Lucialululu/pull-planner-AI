import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterEach, beforeEach, test } from 'node:test'
import { createApp } from '../server/app.ts'
import { claudeArgs, type Ask } from '../server/claude.ts'
import { Game } from '../server/game.ts'
import { Jobs } from '../server/jobs.ts'
import { fill } from '../server/kits.ts'
import { Roster } from '../server/roster.ts'
import { verdictFor, type Look } from '../shared/advice.ts'
import type { Announced, Banner, News } from '../shared/facts.ts'
import type { Pulls, State } from '../shared/schema.ts'

let dir: string
let roster: Roster
let jobs: Jobs
let app: ReturnType<typeof createApp>
let asked: Ask[]
let answers: unknown[]

const day = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString()
const sources = [{ url: 'https://news.example/x', name: 'News', date: null, facts: ['start'] }]
const banner = (name: string, more: Partial<Banner> = {}): Banner => ({ kind: 'character', featured: [name], fourStars: [], version: '4.8', start: day(-3), end: day(20), collaboration: false, counter: null, signatureOf: null, sources, ...more })
const announced = (name: string, kit: Announced['kit']): Announced => ({ name, path: 'Nihility', element: 'Ice', rarity: 5, version: '4.9', kit, notes: kit === 'none' ? [] : [{ text: 'Slows enemies down.', url: 'https://news.example/x' }], sources })
const leak: News = { kind: 'leak', title: 'Someone new in 5.1', summary: 'A fire character.', date: '2026-12-01', url: 'https://news.example/leaks', source: 'Forum', reliability: 'low', reason: 'New account.', outcome: 'open', outcomeUrl: null }
const pulls: Pulls = { jades: 16000, passes: 0, income: 0, character: { pity: 80, guaranteed: true }, lightCone: { pity: 0, guaranteed: false }, fate: { character: { pity: 0, guaranteed: false }, lightCone: { pity: 0, guaranteed: false } } }

const good = {
  verdict: 'pull', best_option: 'new', score: 72, confidence: 'high', summary: 'Pull for Miyabi. Your Kafka gets a partner.',
  reasons: [{ text: 'Kafka likes company.', mine: ['1005'] }, { text: 'You have no Ice damage.', mine: [] }, { text: 'The odds are good.', mine: [] }],
  teams: [{ name: 'Slow and steady', members: [{ id: 'miyabi', owned: false }, { id: '1005', owned: true }, { id: '1308', owned: false }], premium: false, note: 'Acheron is missing.' }], my_teams: [],
  overlap: [{ id: '1005', why: 'Both weaken enemies.' }], eidolon_vs_new: 'Kafka at E1 gains less.', no_banner: [], unknowns: ['The next version.'],
}

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'adviser-'))
  mkdirSync(join(dir, 'game'))
  const write = (name: string, value: unknown) => writeFileSync(join(dir, 'game', name), JSON.stringify(value))
  const c = (id: string, name: string) => ({ id, name, rarity: 5, path: 'Warlock', element: 'Ice' })
  const kit = { short: ['Skill: hits.'], full: ['Skill, Bite: Deals damage.'], eidolons: ['E1, More: Hits harder.'] }
  write('info.json', { version: '4.7.0', synced: '2026-12-25T00:00:00Z' })
  write('paths.json', { Warlock: { name: 'Nihility' } })
  write('elements.json', { Ice: { name: 'Ice' } })
  write('characters.json', { 1005: c('1005', 'Kafka'), 1308: c('1308', 'Acheron'), 1002: c('1002', 'Dan Heng'), 1414: c('1414', 'Dan Heng • Permansor Terrae'), 1014: c('1014', 'Saber') })
  write('kits.json', { characters: { 1005: kit, 1308: kit, 1002: kit, 1414: kit, 1014: kit }, cones: { patience: { name: 'Patience', path: 'Nihility', rarity: 5, text: 'Waits.' }, haste: { name: 'Haste', path: 'The Hunt', rarity: 5, text: 'Runs.' } } })
  const config = { port: 0, database: join(dir, 'r.db'), backups: join(dir, 'b'), game: join(dir, 'game'), art: join(dir, 'art'), ownArt: join(dir, 'own'), notes: resolve('notes') }
  roster = new Roster(config.database, config.backups)
  const game = new Game(config)
  game.extra = () => roster.facts.playable()
  jobs = new Jobs(roster)
  asked = []
  answers = [good]
  app = createApp({ config, game, roster, jobs, ask: async (a) => { asked.push(a); return { value: await (answers.length > 1 ? answers.shift() : answers[0]), seen: new Set() } }, serveApp: false })
  roster.change('1005', { owned: true, eidolon: 1 })
  roster.change('1414', { owned: true })
  roster.pulls = pulls
  roster.facts.replace({ banner: { m: banner('Miyabi') }, character: { miyabi: announced('Miyabi', 'full') }, news: { gossip: leak } })
})
afterEach(() => {
  roster.close()
  rmSync(dir, { recursive: true, force: true })
})

const call = (method: string, path: string, body?: unknown) => app.request(`http://127.0.0.1:4173${path}`, { method, headers: { host: '127.0.0.1:4173' }, body: body === undefined ? undefined : JSON.stringify(body) })
const look = async (path = 'character/miyabi') => (await (await call('GET', `/api/advice/${path}`)).json()) as Look
const analyse = async (path = 'character/miyabi') => {
  const r = await call('POST', `/api/advice/${path}`)
  await jobs.done()
  return r.status
}
const facts = (b: Record<string, Banner>) => roster.facts.replace({ banner: b, character: { miyabi: announced('Miyabi', 'full') }, news: { gossip: leak } })
const option = async (id: string, path?: string) => (await look(path)).options.find((o) => o.id === id)

test('the options: the new one, with light cone, eidolons only for those on a banner, and saving', async () => {
  assert.deepEqual((await look()).options.map((o) => o.id), ['new', 'new-cone', 'skip'])
  facts({ m: banner('Miyabi'), k: banner('Kafka', { start: day(5), end: day(30) }), a: banner('Acheron') })
  assert.deepEqual((await look()).options.map((o) => o.id), ['new', 'new-cone', 'e2:1005', 'e3:1005', 'cone:1005', 'skip'])
  facts({ m: banner('Miyabi'), k: banner('Kafka', { start: day(-30), end: day(-1) }) })
  assert.deepEqual((await look()).options.map((o) => o.id), ['new', 'new-cone', 'skip'], 'a banner that is over does not count')
  // someone I own already gets eidolons instead
  assert.equal((await look('character/kafka')).options[0].id, 'e2:1005')
  assert.equal((await call('GET', '/api/advice/character/nobody')).status, 404)
})

test('pity counts only where it is known to count', async () => {
  // 100 pulls, pity 80 and guaranteed: at most ten are needed
  assert.deepEqual((await option('new'))!.pulls!.worst, 10)
  assert.equal((await option('new'))!.chance!.now, 1)
  facts({ m: banner('Miyabi', { collaboration: true }) })
  assert.equal((await option('new'))!.pulls!.worst, 180)
  assert.match((await option('new'))!.notes[0], /Check the details/)
  facts({ m: banner('Miyabi', { collaboration: true, counter: 'own' }) })
  assert.equal((await option('new'))!.pulls!.worst, 180)
  facts({ m: banner('Miyabi', { collaboration: true, counter: 'shared' }) })
  assert.equal((await option('new'))!.pulls!.worst, 10)
  facts({ s: banner('Saber', { collaboration: true, end: null }) })
  roster.pulls = { ...pulls, fate: { ...pulls.fate, character: { pity: 85, guaranteed: true } } }
  assert.equal((await option('new', 'character/saber'))!.pulls!.worst, 5)
})

test('the signature light cone is named only when there is no doubt', async () => {
  const cone = (name: string, more: Partial<Banner> = {}) => banner(name, { kind: 'lightCone', start: '2026-01-01', end: '2099-01-01', ...more })
  const same = { start: '2026-01-01', end: '2099-01-01' }
  facts({ m: banner('Miyabi', same), p: cone('Patience') })
  assert.match((await option('new-cone'))!.name, /Patience/)
  facts({ m: banner('Miyabi', same), a: banner('Acheron', same), p: cone('Patience'), h: cone('Haste') })
  assert.match((await option('new-cone'))!.name, /Patience/, 'by its path')
  facts({ m: banner('Miyabi', same), a: banner('Acheron', same), p: cone('Patience'), h: cone('Unheard Of') })
  assert.match((await option('new-cone'))!.name, /the signature light cone/)
  facts({ m: banner('Miyabi', same), a: banner('Acheron', same), p: cone('Patience'), h: cone('Unheard Of', { signatureOf: 'Miyabi' }) })
  assert.match((await option('new-cone'))!.name, /Unheard Of/)
  facts({ m: banner('Miyabi', { ...same, end: '2099-01-03' }), p: cone('Patience') })
  assert.match((await option('new-cone'))!.name, /Patience/, 'with an end that is given differently')
})

test('an answer is checked, kept, and shown with names', async () => {
  assert.equal(await analyse(), 200)
  const [saved] = (await look()).saved
  assert.equal(saved.opinion.confidence, 'medium', 'a few notes about the abilities are not enough for more')
  assert.deepEqual(saved.opinion.teams[0].members.map((m) => `${m.name} ${m.owned}`), ['Miyabi false', 'Kafka true', 'Acheron false'])
  assert.deepEqual(saved.changed, [])
  assert.equal(asked.length, 1)
  assert.equal(asked[0].web, false)
  assert.equal(claudeArgs(asked[0])[claudeArgs(asked[0]).indexOf('--tools') + 1], '', 'no tools at all')
})

const refused: [string, object][] = [
  ['someone who does not exist', { teams: [{ name: 'x', members: [{ id: '9999', owned: false }, { id: '1005', owned: true }], note: '' }] }],
  ['a member I do not own', { teams: [{ name: 'x', members: [{ id: '1308', owned: true }, { id: '1005', owned: true }], note: '' }] }],
  ['a reason with someone I do not own', { reasons: [{ text: 'x', mine: ['1308'] }, ...good.reasons.slice(1)] }],
  ['overlap with someone I do not own', { overlap: [{ id: '1308', why: 'x' }] }],
  ['the claim in plain words', { summary: 'Your Acheron needs this.' }],
  ['the claim in other words', { eidolon_vs_new: 'You already own E2 Acheron.' }],
  ['a short name that is not mine', { summary: 'Your Dan Heng likes it.' }],
  ['an option that is not there', { best_option: 'e6:1005' }],
  ['two reasons', { reasons: good.reasons.slice(1) }],
  ['a score of 120', { score: 120 }],
  ['skipping and pulling at once', { verdict: 'skip' }],
]
for (const [what, part] of refused)
  test(`refused: ${what}`, async () => {
    answers = [{ ...good, ...part }]
    await analyse()
    assert.equal(asked.length, 2, 'it gets one chance to correct itself')
    assert.match(asked[1].prompt, /was refused/)
    assert.equal(jobs.job.state, 'failed')
    assert.deepEqual((await look()).saved, [])
  })

test('a corrected answer is kept, and a longer name is not mistaken for a shorter one', async () => {
  answers = [{ ...good, score: -1 }, { ...good, summary: 'Your Dan Heng • Permansor Terrae protects her.' }]
  await analyse()
  assert.equal((await look()).saved.length, 1)
})

test('without published abilities, and for leaks, confidence is low whatever Claude says', async () => {
  roster.facts.replace({ banner: { m: banner('Miyabi') }, character: { miyabi: announced('Miyabi', 'none') }, news: { gossip: leak } })
  await analyse()
  assert.equal((await look()).saved[0].opinion.confidence, 'low')
  answers = [{ ...good, teams: [] }]
  assert.equal(await analyse('leak/gossip'), 200)
  const l = await look('leak/gossip')
  assert.equal(l.saved[0].opinion.confidence, 'low')
  assert.match(l.saved[0].opinion.unknowns[0], /leak/)
  assert.equal(l.name, leak.title)
})

test('with all abilities in our data, high confidence is possible', async () => {
  facts({ a: banner('Acheron') })
  answers = [{ ...good, teams: [] }]
  await analyse('character/acheron')
  assert.equal((await look('character/acheron')).saved[0].opinion.confidence, 'high')
})

test('a leak never reaches the analysis of someone who is announced', async () => {
  await analyse()
  assert.equal(/Someone new in 5\.1|A fire character|Forum/.test(asked[0].prompt), false)
  roster.facts.replace({ ...roster.facts.all(), news: { gossip: { ...leak, outcome: 'wrong', outcomeUrl: 'https://news.example/y' } } })
  assert.equal((await call('POST', '/api/advice/leak/gossip')).status, 409, 'a settled leak needs no advice')
})

test('liking someone changes the verdict and nothing else, and Claude never hears of it', async () => {
  assert.deepEqual([verdictFor('skip', true), verdictFor('pull_if_liked', true), verdictFor('pull', true), verdictFor('skip', false)], ['pull_if_liked', 'pull', 'pull', 'skip'])
  await analyse()
  const before = (await look()).saved[0]
  assert.equal((await call('PATCH', `/api/saved/${before.key}`, { like: true })).status, 200)
  const after = (await look()).saved[0]
  assert.deepEqual({ ...after, like: false }, before)
  await analyse()
  assert.equal((await look()).saved[0].like, true, 'it stays on for the next one')
  assert.equal(asked[0].prompt, asked[1].prompt)
})

test('it is out of date when my roster, my pulls, the character or the banners change', async () => {
  await analyse()
  const changed = async () => (await look()).saved[0].changed
  roster.change('1308', { eidolon: 2 })
  assert.deepEqual(await changed(), [], 'details of someone I do not own do not matter')
  roster.change('1005', { eidolon: 2 })
  assert.deepEqual(await changed(), ['roster'])
  roster.change('1005', { eidolon: 1 })
  roster.pulls = { ...pulls, jades: 1 }
  assert.deepEqual(await changed(), ['pulls'])
  roster.pulls = pulls
  assert.deepEqual(await changed(), [])
  facts({ m: banner('Miyabi', { end: day(40) }) })
  assert.deepEqual(await changed(), ['banners'])
  roster.facts.replace({ banner: { m: roster.facts.all().banner.m }, character: { miyabi: { ...announced('Miyabi', 'full'), element: 'Fire' } }, news: {} })
  assert.ok((await changed()).includes('character'))
})

test('nothing runs by itself, one thing at a time, and cancelling keeps nothing', async () => {
  await look()
  await call('GET', '/api/state')
  assert.equal(asked.length, 0)
  let release = () => {}
  answers = [new Promise((r) => { release = () => r(good) })]
  assert.equal((await call('POST', '/api/advice/character/miyabi')).status, 200)
  assert.equal((await call('POST', '/api/advice/character/miyabi')).status, 409)
  assert.equal((await call('POST', '/api/update')).status, 409)
  assert.equal(((await (await call('GET', '/api/state')).json()) as State).job.state, 'running')
  await call('DELETE', '/api/update')
  release()
  await jobs.done()
  assert.deepEqual((await look()).saved, [])
  assert.equal(await analyse(), 200, 'and the next one may start')
})

test('without abilities or characters it says what to do first', async () => {
  roster.change('1005', { owned: false })
  roster.change('1414', { owned: false })
  assert.match((await look()).problem!, /Mark the characters/)
  rmSync(join(dir, 'game/kits.json'))
  assert.match((await look()).problem!, /npm run sync/)
  assert.equal((await call('POST', '/api/advice/character/miyabi')).status, 409)
  assert.ok((await look()).options.length, 'the odds are there all the same')
})

test('advice is part of the export', async () => {
  await analyse()
  const file = roster.export()
  assert.equal((await call('DELETE', `/api/saved/${(await look()).saved[0].key}`)).status, 200)
  assert.equal((await look()).saved.length, 0)
  assert.equal((await call('POST', '/api/import', file)).status, 200)
  assert.equal((await look()).saved.length, 1)
})

test('numbers are filled into ability texts', () => {
  assert.equal(fill('Deals #1[i]% and #2[f1]% for #3[i] turn(s).\nAgain #4[i].', [1.2, 0.0125, 2]), 'Deals 120% and 1.3% for 2 turn(s). Again ?.')
})

test('my teams: saved, told to Claude, and counted by code', async () => {
  const add = async (t: unknown) => (await call('POST', '/api/teams', t)).status
  assert.equal(await add({ name: 'Best', premium: true, members: ['1005', 'miyabi'] }), 200)
  assert.equal(await add({ name: 'Later', premium: false, members: ['1005', 'miyabi', '1308'] }), 200)
  assert.equal(await add({ name: 'Old', premium: false, members: ['1005', '1414', '1002', '1308'] }), 200)
  for (const bad of [{ name: 'x', premium: true, members: ['1005', '1005'] }, { name: 'x', premium: true, members: ['1', '2', '3', '4', '5'] }]) assert.equal(await add(bad), 400)
  assert.equal(await add({ name: 'x', premium: true, members: ['nobody'] }), 404)
  const change = (team: number, effect: string, instead_of: string | null = null) => ({ team, effect, instead_of, why: 'It fits.' })
  // what completes a team is counted again, whatever Claude calls it
  answers = [{ ...good, my_teams: [change(1, 'step'), change(2, 'completes'), change(3, 'better', '1308')] }]
  await analyse()
  const first = (await look()).saved[0]
  assert.deepEqual(first.opinion.myTeams.map((t) => [t.name, t.premium, t.effect, t.instead?.name, t.missing.map((m) => m.name)]), [['Best', true, 'completes', undefined, []], ['Later', false, 'step', undefined, ['Acheron']], ['Old', false, 'better', 'Acheron', ['Dan Heng']]])
  assert.match(asked[0].prompt, /"my_teams":\[\{"team":1,"name":"Best","premium":true/)
  assert.match(asked[0].prompt, /"name":"Miyabi","owned":false/)
  for (const wrong of [change(9, 'better'), change(3, 'completes'), change(3, 'better', '1014'), change(3, 'better')]) {
    answers = [{ ...good, my_teams: [wrong] }]
    await analyse()
    assert.equal((await look()).saved.length, 1, JSON.stringify(wrong))
  }
  assert.deepEqual(first.changed, [])
  await call('PUT', '/api/teams/1', { name: 'Best', premium: false, members: ['1005', 'miyabi'] })
  assert.deepEqual((await look()).saved[0].changed, ['teams'])
  // everything comes back from the export
  const file = await (await call('GET', '/api/export')).json()
  await call('DELETE', '/api/teams/1')
  await call('POST', '/api/import', file)
  assert.equal(((await (await call('GET', '/api/state')).json()) as State).teams.length, 3)
})

test('advice from before there were teams can still be read', async () => {
  await analyse()
  const [a] = roster.advice.all()
  const { teams: _, ...basis } = a.basis, { myTeams: __, ...opinion } = a.opinion
  const old = { ...a, basis, opinion: { ...opinion, teams: opinion.teams.map(({ premium: ___, ...t }) => t) } }
  roster.advice.replace([old as typeof a])
  const [saved] = (await look()).saved
  assert.deepEqual([saved.changed, saved.opinion.myTeams, saved.opinion.teams[0].premium], [[], [], false])
})
