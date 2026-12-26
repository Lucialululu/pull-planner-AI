import { config, type Config } from './config.ts'
import { Adviser } from './adviser.ts'
import { askClaude } from './claude.ts'
import { Game } from './game.ts'
import { Jobs } from './jobs.ts'
import { Roster } from './roster.ts'
import { startUpdate } from './updater.ts'
import { CHANGED, EFFECT, many, percent, VERDICT } from '../src/advice/words.ts'
import { fieldsOf, inWords, LABELS, title } from '../src/news/proposal.ts'
import { ago, date } from '../src/news/time.ts'
import { names, phases, undated } from '../src/news/upcoming.ts'
import { verdictFor, type Look, type Saved, type Subject } from '../shared/advice.ts'
import { changeKey, slug, type Change } from '../shared/facts.ts'
import { RATES } from '../shared/rates.ts'
import { nameOf, Team } from '../shared/teams.ts'
import { EntryChange, Pulls, type Character, type Entry } from '../shared/schema.ts'

const HELP = `npm run hsr <command>

My characters
  mine                      the ones I own
  list [words]              all characters, or those that match a name, path or element
  show <name>               one character
  own <name> [details]      mark as owned, or change the details:
                            e0 to e6, signature, no-signature, not-built, usable, finished
  unown <name>              no longer owned; the details are kept

My pulls
  pulls                     what I have
  pulls <what> <value> ...  change it: jades, passes, income (jades per version),
                            pity, guaranteed (yes or no), cone-pity, cone-guaranteed,
                            and fate- before the last four for the Fate collaboration

My teams
  teams                     the ones I put together
  team <name> <members>     add one, or change the one with that name. Both in quotes, members
                            with commas: team "Best Acheron" "acheron, jiaoqiu, pela" premium
                            (premium or not-premium; members may be missing or only announced)
  unteam <name>             remove a team

What is coming
  upcoming                  banners and announced characters
  leaks                     open leaks, all speculative
  odds <name>               the odds for my account, only calculated
  advice <name>             the advice I was given before
  analyse <name>            new advice. Uses the Claude plan, takes a minute or two

News
  update                    look for news. Uses the Claude plan, takes some minutes
  review                    the changes it proposes; nothing is saved before I accept it
  accept <number or key>... save these, or "all"
  reject <number or key>... drop these, or "all"
`

/** Something I typed that does not work out. The text says what to do. */
class Mistake extends Error {}
type Out = (line: string) => void

const BUILDS = { 'not-built': 'not_built', usable: 'usable', finished: 'finished' } as const
const BUILD_NAMES = { not_built: 'not built', usable: 'usable', finished: 'finished' }
const words = (c: Character) => slug(`${c.name} ${c.path}`)

/** Picks one by ID, by full name, or by a part of it that fits nobody else. */
function pick<T extends { id: string }>(all: T[], text: string, name: (x: T) => string, more: (x: T) => string = name): T {
  if (!text) throw new Mistake('Say who, for example: npm run hsr show kafka')
  const want = slug(text)
  const exact = all.filter((x) => x.id === text.toLowerCase() || slug(name(x)) === want || slug(more(x)) === want)
  const found = exact.length || !want ? exact : all.filter((x) => want.split('-').every((w) => slug(more(x)).includes(w)))
  if (found.length === 1) return found[0]
  if (!found.length) throw new Mistake(`Nobody here is called "${text}".`)
  throw new Mistake(`"${text}" fits several. Use the ID:\n${found.slice(0, 12).map((x) => `  ${x.id}  ${more(x) === name(x) ? name(x) : `${name(x)}, ${(x as unknown as Character).path}`}`).join('\n')}${found.length > 12 ? `\n  and ${found.length - 12} more` : ''}`)
}

const line = (c: Character, e: Entry | undefined) =>
  `${c.id.padEnd(6)} ${c.name}, ${c.path}, ${c.element}, ${c.rarity} stars${e?.owned ? `: mine at E${e.eidolon}${e.signature ? ' with signature' : ''}${e.build ? `, ${BUILD_NAMES[e.build]}` : ''}` : ''}`

const PULLS: Record<string, [string[], 'number' | 'yes', number?]> = {
  jades: [['jades'], 'number'], passes: [['passes'], 'number'], income: [['income'], 'number'],
  ...Object.fromEntries(['', 'fate-'].flatMap((f) => {
    const at = f ? ['fate'] : []
    return [
      [`${f}pity`, [[...at, 'character', 'pity'], 'number', RATES.character.hard - 1]], [`${f}guaranteed`, [[...at, 'character', 'guaranteed'], 'yes']],
      [`${f}cone-pity`, [[...at, 'lightCone', 'pity'], 'number', RATES.lightCone.hard - 1]], [`${f}cone-guaranteed`, [[...at, 'lightCone', 'guaranteed'], 'yes']],
    ]
  })),
}

function changePulls(before: Pulls, args: string[]): Pulls {
  const next = structuredClone(before)
  if (args.length % 2) throw new Mistake('Give a value after each name, for example: npm run hsr pulls jades 12000 pity 40')
  for (let i = 0; i < args.length; i += 2) {
    const [key, value] = [args[i].toLowerCase(), args[i + 1].toLowerCase()]
    if (!Object.hasOwn(PULLS, key)) throw new Mistake(`There is no "${key}". Use one of: ${Object.keys(PULLS).join(', ')}.`)
    const [path, kind, most = 9_999_999] = PULLS[key]
    if (kind === 'yes' ? !/^(yes|no)$/.test(value) : !/^\d{1,7}$/.test(value) || Number(value) > most) throw new Mistake(kind === 'yes' ? `${key} is yes or no.` : `${key} is a whole number up to ${most}, without dots or commas.`)
    const last = path.at(-1)!
    const target = path.slice(0, -1).reduce((o, k) => o[k] as Record<string, unknown>, next as unknown as Record<string, unknown>)
    target[last] = kind === 'yes' ? value === 'yes' : Number(value)
  }
  return Pulls.parse(next)
}

function showPulls(p: Pulls, out: Out) {
  const counter = (c: Pulls['character']) => `pity ${c.pity}, ${c.guaranteed ? 'the next one is guaranteed' : 'no guarantee'}`
  out(`${p.jades} jades and ${p.passes} passes, together ${many(p.passes + Math.floor(p.jades / RATES.jadesPerPass))}`)
  out(`${p.income} jades per version`)
  out(`Characters: ${counter(p.character)}`)
  out(`Light cones: ${counter(p.lightCone)}`)
  out(`Fate collaboration: characters ${counter(p.fate.character)}; light cones ${counter(p.fate.lightCone)}`)
}

function showOdds(look: Look, out: Out) {
  for (const o of look.options) {
    if (!o.pulls || !o.chance || !o.budget) continue
    out(`${o.name}: ${percent(o.chance.now)} now (${many(o.budget.now)}), ${percent(o.chance.then)} by the end (${many(o.budget.then)}). Usually costs ${o.pulls.typical}, rarely over ${o.pulls.likely}, at most ${o.pulls.worst}.`)
    for (const n of o.notes) out(`  ${n}`)
  }
}

function showAdvice(s: Saved, speculative: boolean, now: number, out: Out) {
  const o = s.opinion
  const part = (heading: string, lines: string[]) => { if (lines.length) out(`\n${heading}\n${lines.map((l) => `- ${l}`).join('\n')}`) }
  out(`${speculative ? 'SPECULATIVE. ' : ''}${s.name}: ${VERDICT[verdictFor(o.verdict, s.like)]}`)
  out(`Best option: ${s.options.find((x) => x.id === o.best)?.name}. Gain for the account ${o.score} of 100, confidence ${o.confidence}.`)
  if (s.changed.length) out(`Out of date: ${names(s.changed.map((c) => CHANGED[c]))} changed since then.`)
  out(`\n${o.summary}`)
  part('Why', o.reasons.map((r) => r.text))
  part('For the teams I built', o.myTeams.map((t) => `${t.name}${t.premium ? ' (premium)' : ''}: ${EFFECT[t.effect]}${t.instead ? `, in place of ${t.instead.name}` : ''}. ${t.missing.length ? `Still missing: ${names(t.missing.map((m) => m.name))}. ` : ''}${t.why}`))
  part('Teams', o.teams.map((t) => `${t.name}${t.premium ? ' (premium)' : ''}: ${t.members.map((m) => `${m.name}${m.owned ? '' : ' (missing)'}`).join(', ')}. ${t.note}`.trim()))
  part('Who already does this', o.overlap.map((x) => `${x.name}: ${x.why}`))
  part('Or more of someone I own', o.eidolonVsNew ? [o.eidolonVsNew] : [])
  part('Better, but without a banner for now', o.noBanner.map((x) => `${x.name}, ${x.what}: ${x.why}`))
  part('What is not certain', o.unknowns)
  out(`\nClaude ${s.model}, ${ago(s.made, now)}. A reasoned opinion, not a damage simulation.`)
}

/** Runs one command. Everything goes through the same checks as in the app. Returns the exit code. */
export async function hsr(args: string[], out: Out, use: Config = config, ask = askClaude, stop?: AbortSignal): Promise<number> {
  if (!args.length || args[0] === 'help') { out(HELP); return 0 }
  const game = new Game(use)
  const roster = new Roster(use.database, use.backups)
  try {
    game.extra = () => roster.facts.playable()
    roster.move(game.replaced)
    const jobs = new Jobs(roster)
    const adviser = new Adviser({ config: use, game, roster, jobs }, ask)
    await command(args, out, { game, roster, jobs, adviser, ask, stop })
    return 0
  } catch (e) {
    if (!(e instanceof Mistake)) throw e
    out(e.message)
    return 1
  } finally {
    roster.close()
  }
}

type With = { game: Game; roster: Roster; jobs: Jobs; adviser: Adviser; ask: typeof askClaude; stop?: AbortSignal }
async function command([name, ...args]: string[], out: Out, { game, roster, jobs, adviser, ask, stop }: With) {
  const text = args.join(' ').trim()
  const now = Date.now()
  const character = (t: string) => {
    if (!game.data) throw new Mistake('There is no character data yet. Run npm run sync once.')
    return pick(game.characters(), t, (c) => c.name, words)
  }
  const { facts } = roster
  const from = () => ({ characters: game.characters(), facts: facts.all(), portraits: {} })
  /** Someone on a banner, announced, or in an open leak. */
  const subject = (t: string): Subject => {
    const f = from()
    const people = [...phases(f, now).flatMap((p) => p.people), ...undated(f)].map((p) => ({ type: 'character' as const, id: p.id, name: p.name }))
    const leaks = Object.entries(f.facts.news).filter(([, n]) => n.kind === 'leak').map(([id, n]) => ({ type: 'leak' as const, id, name: n.title }))
    const all = [...new Map(people.map((p) => [p.id, p])).values(), ...leaks]
    try {
      const { type, id } = pick(all, t, (x) => x.name)
      return { type, id }
    } catch (e) {
      throw e instanceof Mistake && t && !e.message.includes('several') ? new Mistake(`${e.message} Only announced characters, banners and leaks have odds and advice; see: npm run hsr upcoming`) : e
    }
  }
  const look = (s: Subject) => adviser.look(s) ?? (() => { throw new Mistake('Nothing is announced about them.') })()
  /** Waits for a job of this program and says what it is doing. */
  const follow = async () => {
    const cancel = () => jobs.cancel()
    stop?.addEventListener('abort', cancel, { once: true })
    let step = ''
    const tell = () => { if (jobs.job.state === 'running' && jobs.job.step !== step) out((step = jobs.job.step)) }
    tell()
    const timer = setInterval(tell, 250)
    await jobs.done()
    clearInterval(timer)
    stop?.removeEventListener('abort', cancel)
    if (stop?.aborted) throw new Mistake('Cancelled. Nothing was saved.')
    if (jobs.job.state === 'failed') throw new Mistake(jobs.job.message)
  }
  const showReview = () => {
    const review = facts.review
    if (!review) return out('There are no proposed changes to go through.')
    review.changes.forEach((c, i) => {
      const old = facts.all()[c.type][c.id] as Record<string, unknown> | undefined
      const value = c.value as Record<string, unknown> | null
      const { what, name: who } = title(c, c.value ?? (old as Change['value'] | undefined) ?? null)
      out(`${i + 1}. ${!c.value ? 'Remove' : old ? 'Changed' : 'New'} ${what}: ${who}${what === 'leak' ? ' (speculative)' : ''}  [${changeKey(c)}]`)
      if (c.why) out(`   ${c.why}`)
      for (const f of fieldsOf(value, old)) out(`   ${LABELS[f]}: ${old ? `${inWords(f, old[f]) ?? 'not known'} -> ` : ''}${inWords(f, value![f]) ?? 'not known'}`)
      const read = c.value && 'sources' in c.value ? c.value.sources.map((s) => s.url) : c.value ? [c.value.url] : []
      if (read.length) out(`   Read at ${read.join(' ')}`)
    })
    if (review.refused.length) out(`\nRefused by the checks:\n${review.refused.map((r) => `- ${r.what}: ${r.why}`).join('\n')}`)
    out('\nNothing of this is saved yet. Use accept or reject with the numbers or the keys in brackets.')
  }
  const answer = (yes: boolean) => {
    const review = facts.review
    if (!review) throw new Mistake('There are no proposed changes to go through.')
    if (!args.length) throw new Mistake(`Say which, for example: npm run hsr ${name} 1 3`)
    const keys = review.changes.map(changeKey)
    const chosen = args.length === 1 && args[0] === 'all' ? keys : [...new Set(args.map((a) => {
      const key = /^\d+$/.test(a) ? keys[Number(a) - 1] : keys.find((k) => k === a)
      if (!key) throw new Mistake(`There is no proposal "${a}". Nothing was changed.`)
      return key
    }))]
    if (chosen.length) facts.answer(yes ? chosen : [], yes ? [] : chosen)
    else facts.review = null
    if (yes) roster.move(game.replaced)
    out(`${yes ? 'Saved' : 'Dropped'}: ${chosen.join(', ') || 'nothing was left'}.`)
    const left = facts.review?.changes.length
    if (left) out(`${left} still to go through. The numbers have changed; see: npm run hsr review`)
  }

  /** Anyone who can be in a team: the characters, and those who are only announced. */
  const anyone = () => {
    const there = new Set(game.characters().map((c) => slug(c.name)))
    return [...game.characters(), ...Object.entries(facts.all().character).filter(([id, a]) => !there.has(id) && !there.has(slug(a.name))).map(([id, a]) => ({ id, name: a.name, path: a.path ?? 'path not known' }))]
  }
  const teamLine = (t: Team) => {
    const all = anyone(), mine = roster.all(), called = (id: string) => all.find((c) => c.id === id)?.name
    return `${nameOf(t, called)}${t.premium ? ' (premium)' : ''}: ${t.members.map((id) => `${called(id) ?? id}${mine[id]?.owned ? '' : ' (not owned yet)'}`).join(', ') || 'nobody yet'}`
  }
  const teamCalled = (called: string) => {
    const all = anyone()
    const same = roster.teams.all(game.characters()).filter((t) => slug(nameOf(t, (id) => all.find((c) => c.id === id)?.name)) === slug(called))
    if (same.length > 1) throw new Mistake(`Several teams are called "${called}". Rename one in the app first.`)
    return same[0]
  }

  switch (name) {
    case 'mine': {
      const all = roster.all(), mine = game.characters().filter((c) => all[c.id]?.owned)
      out(mine.length ? `${mine.length} characters\n${mine.map((c) => line(c, all[c.id])).join('\n')}` : 'None are marked yet. For example: npm run hsr own kafka e1')
      return
    }
    case 'list': {
      const all = roster.all(), want = slug(text).split('-')
      const found = game.characters().filter((c) => { const s = slug(`${c.name} ${c.path} ${c.element}`); return want.every((w) => s.includes(w)) })
      return out(found.map((c) => line(c, all[c.id])).join('\n') || `Nobody fits "${text}".`)
    }
    case 'show': {
      const c = character(text)
      return out(line(c, roster.get(c.id)))
    }
    case 'own': {
      const change: EntryChange = { owned: true }
      const who: string[] = []
      for (const a of args) {
        const w = a.toLowerCase()
        if (/^e[0-6]$/.test(w)) change.eidolon = Number(w[1])
        else if (w === 'signature' || w === 'no-signature') change.signature = w === 'signature'
        else if (Object.hasOwn(BUILDS, w)) change.build = BUILDS[w as keyof typeof BUILDS]
        else who.push(a)
      }
      const c = character(who.join(' '))
      roster.change(c.id, EntryChange.parse(change))
      return out(line(c, roster.get(c.id)))
    }
    case 'unown': {
      const c = character(text)
      if (!roster.get(c.id).owned) return out(`${c.name} was not marked as owned.`)
      roster.change(c.id, { owned: false })
      return out(`${c.name} is no longer marked as owned. The details are kept.`)
    }
    case 'pulls':
      if (args.length) roster.pulls = changePulls(roster.pulls, args)
      return showPulls(roster.pulls, out)
    case 'teams': return out(roster.teams.all(game.characters()).map(teamLine).join('\n') || 'There are no teams yet. For example: npm run hsr team "Best Acheron" "acheron, pela"')
    case 'team': {
      const [called = '', members = '', tag, ...rest] = args
      if (!called.trim() || !members.trim() || rest.length || (tag && tag !== 'premium' && tag !== 'not-premium')) throw new Mistake('Give a name and the members, both in quotes: npm run hsr team "Best Acheron" "acheron, pela" premium')
      const all = anyone(), old = teamCalled(called)
      const ids = members.split(',').map((m) => m.trim()).filter(Boolean).map((m) => pick(all, m, (c) => c.name, (c) => `${c.name} ${c.path}`).id)
      if (ids.length > 4 || new Set(ids).size < ids.length) throw new Mistake('A team has up to four different characters.')
      if (called.trim().length > 60) throw new Mistake('That name is too long. 60 letters is the most.')
      const t = Team.parse({ name: old?.name ?? called.trim(), premium: tag ? tag === 'premium' : (old?.premium ?? false), members: ids })
      if (old) roster.teams.change(old.key, t)
      else roster.teams.add(t)
      return out(`${old ? 'Changed' : 'Added'}. ${teamLine(t)}`)
    }
    case 'unteam': {
      const t = teamCalled(text)
      if (!t) throw new Mistake(`There is no team called "${text}".`)
      roster.teams.remove(t.key)
      return out(`Removed. ${teamLine(t)}`)
    }
    case 'upcoming': {
      const f = from(), all = roster.all()
      const who = (p: ReturnType<typeof undated>[number]) => `${p.name}${p.character && all[p.character.id]?.owned ? ` (mine at E${all[p.character.id].eidolon})` : ''}`
      for (const p of phases(f, now)) {
        const when = p.state === 'now' ? `Now${p.end ? `, until ${date(p.end)}` : ', no end date'}` : p.start ? `From ${date(p.start)}${p.end ? ` until ${date(p.end)}` : ''}` : 'No date yet'
        out(`${when}${p.version ? `, version ${p.version}` : ''}${p.collaboration ? ', collaboration' : ''}`)
        if (p.people.length) out(`  Characters: ${p.people.map(who).join(', ')}`)
        if (p.lightCones.length) out(`  Light cones: ${p.lightCones.join(', ')}`)
      }
      const rest = undated(f)
      if (rest.length) out(`Announced without a banner\n  ${rest.map(who).join(', ')}`)
      return out(facts.updated ? `\nLast looked for news ${ago(facts.updated, now)}.` : '\nNobody has looked for news yet: npm run hsr update')
    }
    case 'leaks': {
      const open = Object.entries(facts.all().news).filter(([, n]) => n.kind === 'leak' && n.outcome === 'open')
      if (!open.length) return out('There are no open leaks.')
      out('Speculative. Nothing here is announced.')
      for (const [id, n] of open) out(`\n${n.title}  [${id}]\n  ${n.summary}\n  Reliability ${n.reliability}: ${n.reason}\n  ${n.url}`)
      return
    }
    case 'odds': {
      const s = subject(text), l = look(s)
      out(`${s.type === 'leak' ? 'SPECULATIVE. ' : ''}${l.name}`)
      return showOdds(l, out)
    }
    case 'advice': {
      const s = subject(text), [first, ...older] = look(s).saved
      if (!first) return out('There is no advice about them yet. To ask for it, which uses the Claude plan: npm run hsr analyse <name>')
      showAdvice(first, s.type === 'leak', now, out)
      if (older.length) out(`\nEarlier: ${older.map((o) => `${VERDICT[verdictFor(o.opinion.verdict, o.like)]} (${o.opinion.score} of 100) ${ago(o.made, now)}`).join('; ')}`)
      return
    }
    case 'analyse': {
      const s = subject(text), problem = adviser.start(s)
      if (problem) throw new Mistake(problem)
      await follow()
      out('')
      return showAdvice(look(s).saved[0], s.type === 'leak', Date.now(), out)
    }
    case 'update':
      if (facts.review) throw new Mistake('There are still proposed changes to go through: npm run hsr review')
      if (!startUpdate(jobs, roster, ask)) throw new Mistake('Claude is busy with something else. Wait for it, or cancel it in the app.')
      await follow()
      out('')
      return facts.review ? showReview() : out('Nothing new was found.')
    case 'review': return showReview()
    case 'accept': return answer(true)
    case 'reject': return answer(false)
    default: throw new Mistake(`There is no command "${name}".\n\n${HELP}`)
  }
}

if (process.argv[1] === import.meta.filename) {
  const stop = new AbortController()
  process.once('SIGINT', () => stop.abort()).once('SIGTERM', () => stop.abort())
  process.exitCode = await hsr(process.argv.slice(2), console.log, config, askClaude, stop.signal)
}
