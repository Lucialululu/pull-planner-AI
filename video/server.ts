/**
 * The app for the film and for the pictures in the README. It works on a copy of
 * data/ in a temporary folder that is deleted at the end, so nothing the film does
 * reaches the real roster. Claude is not asked: the answer is one it gave before.
 */
import { constants, cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { backup, DatabaseSync } from 'node:sqlite'
import type { Analysis, Reply } from '../shared/advice.ts'
import { start } from '../server/start.ts'

/** Who the advice is about, and the team that is put together again in the film. */
const ABOUT = 'robin-summeretto', TEAM = '1407'
/** Released a few days ago, and still without a picture in the data. */
const WITHOUT = ['ellen', 'astra-yao']

const data = resolve('data'), dir = mkdtempSync(join(tmpdir(), 'pull-planner-film-'))
const end = () => rmSync(dir, { recursive: true, force: true })
const real = new DatabaseSync(join(data, 'roster.db'), { readOnly: true })
await backup(real, join(dir, 'roster.db'))
real.close()
for (const d of ['game', 'art']) cpSync(join(data, d), join(dir, d), { recursive: true, mode: constants.COPYFILE_FICLONE })
cpSync('notes', join(dir, 'notes'), { recursive: true })
const known = JSON.parse(readFileSync('notes/characters.json', 'utf8'))
writeFileSync(join(dir, 'notes', 'characters.json'), JSON.stringify({ ...known, characters: known.characters.filter((c: { id: string }) => !WITHOUT.includes(c.id)) }))

let said: Analysis | undefined
const reply = ({ opinion: o }: Analysis): Reply => ({
  verdict: o.verdict, best_option: o.best, score: o.score, confidence: o.confidence, summary: o.summary,
  reasons: o.reasons.map((r) => ({ text: r.text, mine: r.mine.map((m) => m.id) })),
  teams: o.teams.map((t) => ({ ...t, members: t.members.map(({ id, owned }) => ({ id, owned })) })), my_teams: [],
  overlap: o.overlap.map(({ id, why }) => ({ id, why })), eidolon_vs_new: o.eidolonVsNew,
  no_banner: o.noBanner.map(({ id, what, why }) => ({ id, what, why })), unknowns: o.unknowns.slice(0, 6),
})

start({ port: Number(process.env.PORT ?? 5199), database: join(dir, 'roster.db'), backups: join(dir, 'backups'), game: join(dir, 'game'), art: join(dir, 'art'), ownArt: join(dir, 'own-art'), notes: join(dir, 'notes') }, {
  name: 'The film', end,
  ask: async (a) => {
    await new Promise((r) => setTimeout(r, 800))
    a.signal?.throwIfAborted()
    return { value: reply(said!), seen: new Set<string>() }
  },
  fill: (roster) => {
    for (const id of WITHOUT) roster.facts.remove('character', id)
    const old = roster.advice.of({ type: 'character', id: ABOUT })
    if (!old.length) { end(); throw new Error(`There is no saved advice about ${ABOUT} to show`) }
    said = old[0]
    // as if nobody had asked yet
    for (const a of old) roster.advice.remove(a.key)
    for (const t of roster.teams.all()) if (t.members[0] === TEAM) roster.teams.remove(t.key)
  },
})
