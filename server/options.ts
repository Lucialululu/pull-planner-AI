import { moment, slug, type Banner, type Facts } from '../shared/facts.ts'
import type { Option, Subject } from '../shared/advice.ts'
import { both, budget, chance, copies, cost, FRESH, type Counter, type Dist } from '../shared/odds.ts'
import { FATE, NORMAL_COUNTER, RATES, SIGNATURES } from '../shared/rates.ts'
import type { Character, Entry, Pulls } from '../shared/schema.ts'
import type { Kits } from './kits.ts'

type From = { characters: Character[]; roster: Record<string, Entry>; pulls: Pulls; facts: Facts; kits: Kits | null; now: number }
/** An option with what the prompt needs besides: whom it is about and which light cone. */
export type Choice = Option & { who: string | null; cone: string | null }

const over = (b: Banner, now: number) => !!b.end && moment(b.end, 'end') <= now
const begun = (b: Banner, now: number) => !!b.start && moment(b.start, 'start') <= now
/** What runs now comes first, then what begins soonest. */
const soonest = (a: Banner, b: Banner) => (a.start ? moment(a.start, 'start') : Infinity) - (b.start ? moment(b.start, 'start') : Infinity)
const bannersOf = (facts: Facts, kind: Banner['kind'], name: string, now: number) =>
  Object.values(facts.banner).filter((b) => b.kind === kind && !over(b, now) && b.featured.some((n) => slug(n) === slug(name))).sort(soonest)

/** Which counter a banner uses. An unknown one starts at zero: pity is never assumed to carry over. */
function counterOf(name: string, b: Banner | undefined, key: 'character' | 'lightCone', pulls: Pulls): { counter: Counter; note: string | null } {
  const listed = (list: string[]) => list.some((n) => slug(n) === slug(name) || b?.featured.some((f) => slug(f) === slug(n)))
  if (listed(FATE)) return { counter: pulls.fate[key], note: 'The Fate collaboration has its own pity, which is used here.' }
  if (!b?.collaboration || b.counter === 'shared' || listed(NORMAL_COUNTER)) return { counter: pulls[key], note: null }
  return { counter: FRESH, note: b.counter === 'own' ? 'This collaboration has its own pity, counted from zero here.' : 'Nobody has said whether your pity counts for this collaboration, so it is counted from zero. Check the details in the game.' }
}

/** The signature light cone on a banner next to a character, if there is no doubt which one it is. */
function signature(name: string, path: string | null, b: Banner | undefined, { facts, kits, now }: From): { name: string; banner: Banner } | null {
  const cones = Object.values(facts.banner).filter((c) => c.kind === 'lightCone' && !over(c, now))
  const said = cones.find((c) => (c.signatureOf ? slug(c.signatureOf) === slug(name) : c.featured.includes(SIGNATURES[slug(name)])))
  if (said) return { name: said.featured[0], banner: said }
  if (!b?.start) return null
  // light cones and characters that are already spoken for leave the others clearer
  const taken = (n: string) => slug(n) in SIGNATURES || cones.some((c) => c.signatureOf && slug(c.signatureOf) === slug(n))
  const others = cones.filter((c) => !c.signatureOf && !Object.values(SIGNATURES).includes(c.featured[0]))
  // the end may be given as a day here and as an hour there, so the start alone is the second try
  for (const beside of [(c: Banner) => c.start === b.start && c.end === b.end, (c: Banner) => c.start === b.start]) {
    const found = others.filter(beside).map((c) => ({ name: c.featured[0], banner: c }))
    const known = path && found.every((c) => kits?.cones[slug(c.name)])
    const sure = known ? found.filter((c) => kits!.cones[slug(c.name)].path === path) : found
    // several characters at the same time leave it open, unless the paths tell them apart
    const people = Object.values(facts.banner).filter((c) => c.kind === 'character' && beside(c)).flatMap((c) => c.featured).filter((n) => !taken(n))
    if (sure.length === 1 && (people.length === 1 || sure.length < found.length)) return sure[0]
  }
  return null
}

/** Everything I could realistically do, with its odds. */
export function choices(subject: Subject, target: { name: string; id: string; path: string | null }, from: From): Choice[] {
  const { characters, roster, pulls, facts, now } = from
  const out: Choice[] = []
  const add = (id: string, name: string, who: string, count: number, withCone: boolean, on: { name: string; path: string | null; banner?: Banner }) => {
    const cone = withCone ? signature(on.name, on.path, on.banner, from) : null
    const parts: Dist[] = [], notes: string[] = []
    const main = count ? on.banner : (cone?.banner ?? on.banner)
    if (count) {
      const c = counterOf(on.name, on.banner, 'character', pulls)
      parts.push(copies(RATES.character, c.counter, count))
      if (c.note) notes.push(c.note)
    }
    if (withCone) {
      const c = counterOf(cone?.name ?? on.name, cone?.banner ?? on.banner, 'lightCone', pulls)
      parts.push(copies(RATES.lightCone, c.counter, 1))
      if (c.note && !notes.includes(c.note)) notes.push(c.note)
      if (!cone && on.banner) notes.push('No page says for certain which light cone is the signature.')
    }
    const dist = parts.reduce(both)
    // pulls are still possible until the end; without one, until it begins
    const until = main?.end ? moment(main.end, 'end') : main?.start && !begun(main, now) ? moment(main.start, 'start') : null
    const have = budget(pulls, now, until)
    if (until === null) notes.push(main && begun(main, now) ? 'It has no end date, so only what you have now is counted.' : 'There is no date yet, so only what you have now is counted.')
    out.push({
      id, name: name.replace('{cone}', cone?.name ?? (name.startsWith('{') ? 'Signature light cone' : 'the signature light cone')), who, cone: cone?.name ?? null,
      when: main && begun(main, now) ? 'now' : main?.start ? 'next' : 'open', until: main?.end ?? null,
      pulls: cost(dist), chance: { now: chance(dist, have.now), then: chance(dist, have.then) }, budget: have, notes,
    })
  }
  /** The next steps for someone I own: one or two eidolons, and the light cone. */
  const more = (c: { id: string; name: string; path: string | null }, e: Entry, banner: Banner | undefined) => {
    for (const n of [1, 2]) if (e.eidolon + n <= 6) add(`e${e.eidolon + n}:${c.id}`, `${c.name} from E${e.eidolon} to E${e.eidolon + n}`, c.id, n, false, { ...c, banner })
    if (!e.signature) add(`cone:${c.id}`, `{cone} for ${c.name}`, c.id, 0, true, { ...c, banner })
  }

  const banner = subject.type === 'leak' ? undefined : bannersOf(facts, 'character', target.name, now)[0]
  const mine = roster[target.id]
  if (mine?.owned) more(target, mine, banner)
  else {
    add('new', `${target.name} at E0`, target.id, 1, false, { ...target, banner })
    add('new-cone', `${target.name} with {cone}`, target.id, 1, true, { ...target, banner })
  }
  // someone I own only counts while a banner for them is on or announced
  for (const c of characters) {
    if (c.id === target.id || !roster[c.id]?.owned) continue
    const own = bannersOf(facts, 'character', c.name, now)[0]
    // two forms of one name, such as the Trailblazers, are never on a banner
    if (own && characters.filter((x) => x.name === c.name).length === 1) more(c, roster[c.id], own)
  }
  out.push({ id: 'skip', name: 'Skip and save', who: null, cone: null, when: null, until: null, pulls: null, chance: null, budget: null, notes: [] })
  return out
}
