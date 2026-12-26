/**
 * `npm run demo` shows the app with invented characters, news and pictures. It
 * uses a temporary folder and never touches the real roster, the internet or Claude.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Reply } from '../shared/advice.ts'
import type { Announced, Banner, Facts, News } from '../shared/facts.ts'
import { saveArt } from './art.ts'
import { ClaudeProblem, type Ask } from './claude.ts'
import { portrait } from './demo-art.ts'
import { start } from './start.ts'

const PATHS = ['Destruction', 'The Hunt', 'Erudition', 'Harmony', 'Nihility', 'Preservation', 'Abundance', 'Remembrance']
const ELEMENTS = ['Physical', 'Fire', 'Ice', 'Lightning', 'Wind', 'Quantum', 'Imaginary']
const NAMES = ['Orrin Vale', 'Tessaly', 'Ilva Marrow', 'Kestrel Nine', 'Bram Cinder', 'Sefa', 'Quill', 'Odessa Rook', 'Moth', 'Juno Harrow', 'Calloway', 'Wren Sable', 'Ashgrove', 'Pim', 'Lio Farrow', 'Vesna', 'Thorne', 'Marlow Finch', 'Nadia Coil', 'Brisk', 'Emmer', 'Isolde Quarry', 'Tamsin', 'Oto', 'Rhea Lantern', 'Garnet', 'Sorrel', 'Hollis Wake', 'Una', 'Dorian Slate', 'Bexley', 'Mirelle', 'Cobalt', 'Ansel Reed', 'Fenn', 'Lucan Tide', 'Petra', 'Yarrow', 'Corvin', 'Nell Ember']
const id = (name: string) => String(9001 + NAMES.indexOf(name))
const day = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10)
const page = (name: string, ...facts: string[]) => ({ url: 'https://example.com/demo', name, date: day(-4), facts })

const dir = mkdtempSync(join(tmpdir(), 'pull-planner-demo-'))
const config = { port: Number(process.env.PORT ?? 4180), database: join(dir, 'roster.db'), backups: join(dir, 'backups'), game: join(dir, 'game'), art: join(dir, 'art'), ownArt: join(dir, 'own-art'), notes: join(dir, 'notes') }
const write = (folder: string, name: string, value: unknown) => writeFileSync(join(folder, `${name}.json`), JSON.stringify(value))
for (const d of [config.game, config.notes]) mkdirSync(d)

const people = NAMES.map((name, i) => ({ id: id(name), name, rarity: i % 4 === 3 && name !== 'Nell Ember' ? 4 : 5, path: PATHS[(i * 5 + 2) % PATHS.length], element: ELEMENTS[(i * 3 + 1) % ELEMENTS.length] }))
const same = (names: string[]) => Object.fromEntries(names.map((name) => [name, { name }]))
const kit = { short: ['Skill: Strikes one enemy.'], full: ['Skill, Strike: Deals damage to one enemy.'], eidolons: ['E1, Again: Strikes twice.'] }
write(config.game, 'info', { version: '1.0', synced: new Date().toISOString() })
write(config.game, 'paths', same(PATHS))
write(config.game, 'elements', same(ELEMENTS))
write(config.game, 'characters', Object.fromEntries(people.map((c) => [c.id, c])))
write(config.game, 'kits', { characters: Object.fromEntries(people.map((c) => [c.id, kit])), cones: {} })
write(config.notes, 'characters', { characters: [] })
write(config.notes, 'releases', { versions: Object.fromEntries(people.map((c, i) => [c.id, `${1 + Math.floor(i / 10)}.${i % 10}`])) })
write(config.notes, 'strengths', { notes: [] })

const NEW = 'Sable Winterlight'
const banner = (featured: string, from: number, more: Partial<Banner> = {}): Banner => ({ kind: 'character', featured: [featured], fourStars: ['Quill', 'Pim', 'Oto'].slice(0, 3), version: '5.0', start: day(from), end: day(from + 21), collaboration: false, counter: 'shared', signatureOf: null, sources: [page('Demo announcement', 'featured', 'start', 'end')], ...more })
const news = (kind: News['kind'], ago: number, title: string, summary: string, more: Partial<News> = {}): News => ({ kind, title, summary, date: day(-ago), url: 'https://example.com/demo', source: 'Demo source', reliability: null, reason: null, outcome: null, outcomeUrl: null, ...more })
const announced: Announced = { name: NEW, path: 'Harmony', element: 'Ice', rarity: 5, version: '5.0', kit: 'partly', notes: [{ text: 'Lends her own speed to one teammate.', url: 'https://example.com/demo' }, { text: 'Her ultimate freezes the turn order for a moment.', url: 'https://example.com/demo' }], sources: [page('Demo announcement', 'name', 'path', 'element', 'version')] }
const facts: Facts = {
  banner: { 'winterlight': banner(NEW, 9), 'nell-ember': banner('Nell Ember', -8, { version: '4.9' }), 'first-snow': banner('First Snow', 9, { kind: 'lightCone', signatureOf: NEW, fourStars: [] }) },
  character: { 'sable-winterlight': announced },
  news: {
    'livestream': news('official', 2, 'The next version starts in nine days', 'A new region opens, and everybody gets ten passes for logging in.'),
    'reveal': news('official', 5, `${NEW} joins in 5.0`, 'She walks the Harmony and uses Ice.'),
    'rerun': news('official', 11, 'Nell Ember is back', 'Her banner runs for three weeks.'),
    'talk': news('leak', 1, 'A second form for Corvin?', 'He is said to return on a different path in 5.2.', { reliability: 'low', reason: 'A new account without earlier posts.', outcome: 'open' }),
    'speed': news('leak', 6, `${NEW} may give speed to a teammate`, 'The numbers are from a test version.', { reliability: 'high', reason: 'This source was right about the last three versions.', outcome: 'confirmed', outcomeUrl: 'https://example.com/demo' }),
  },
}
const MINE = ['Orrin Vale', 'Tessaly', 'Ilva Marrow', 'Kestrel Nine', 'Bram Cinder', 'Quill', 'Moth', 'Calloway', 'Wren Sable', 'Pim', 'Lio Farrow', 'Vesna', 'Brisk', 'Isolde Quarry', 'Oto', 'Rhea Lantern', 'Sorrel', 'Dorian Slate', 'Bexley', 'Mirelle', 'Fenn', 'Petra', 'Yarrow', 'Corvin']

const reply = (who: string): Reply => {
  const m = (name: string) => ({ id: id(name), owned: MINE.includes(name) })
  return {
    verdict: 'pull', best_option: 'new', score: 76, confidence: 'low',
    summary: 'This answer is part of the demo. Corvin has nobody who makes him faster, and that is what this team is missing.',
    reasons: [{ text: 'Corvin acts late in every fight, and speed is what he lacks.', mine: [id('Corvin')] }, { text: 'Tessaly already keeps the team alive, so there is a free place.', mine: [id('Tessaly')] }, { text: 'With the income until the banner ends, the chance is good.', mine: [] }],
    teams: [{ name: 'Fast and cold', members: [{ id: who, owned: false }, m('Corvin'), m('Tessaly'), m('Nell Ember')], premium: true, note: 'Nell Ember is the best fourth. Moth also works.' }],
    my_teams: [], overlap: [{ id: id('Moth'), why: 'Also helps one teammate, but with attack.' }],
    eidolon_vs_new: '', no_banner: [], unknowns: ['Not all abilities are published yet.'],
  } as Reply
}
const ask = async (a: Ask) => {
  a.signal?.throwIfAborted()
  await new Promise((r) => setTimeout(r, 2500))
  if (a.web) throw new ClaudeProblem('This is the demo. It does not look anything up.')
  return { value: reply('sable-winterlight'), seen: new Set<string>() }
}

console.log('Drawing the demo portraits')
await Promise.all([...people, { id: 'sable-winterlight' }].map(async (c, i) => saveArt(await portrait(i + 1), config.art, c.id)))
start(config, {
  name: 'The demo', ask,
  fill: (roster) => {
    MINE.forEach((name, i) => roster.change(id(name), { owned: true, eidolon: i % 7 === 2 ? 2 : i % 5 === 0 ? 1 : 0, signature: i % 4 === 0, build: (['finished', 'usable', 'not_built'] as const)[i % 3] }))
    roster.pulls = { ...roster.pulls, jades: 12400, passes: 18, income: 9000, character: { pity: 41, guaranteed: true }, lightCone: { pity: 12, guaranteed: false } }
    roster.facts.replace(facts)
    roster.facts.updated = new Date().toISOString()
    roster.teams.add({ name: 'Ember march', premium: true, members: ['Orrin Vale', 'Nell Ember', 'Tessaly', 'Moth'].map(id) })
    roster.teams.add({ name: 'Quiet winter', premium: false, members: ['sable-winterlight', ...['Corvin', 'Rhea Lantern'].map(id)] })
  },
  end: () => rmSync(dir, { recursive: true, force: true }),
})
