import { moment, slug, type Announced, type Banner } from '../../shared/facts.ts'
import type { Art, Character, State } from '../../shared/schema.ts'

/** Someone on a banner or announced, put together from the game data and the announcements. */
export type Person = { id: string; name: string; character?: Character; announced?: Announced; art: Art | null; path: string | null; element: string | null; rarity: number | null; banners: Banner[] }
/** Banners that run at the same time. */
export type Phase = { key: string; start: string | null; end: string | null; version: string | null; collaboration: boolean; people: Person[]; lightCones: string[]; state: 'now' | 'next' | 'open' }

type From = Pick<State, 'characters' | 'facts' | 'portraits'>

export function person({ characters, facts, portraits }: From, id: string): Person | null {
  const announced = facts.character[id] as Announced | undefined
  const character = characters.find((c) => slug(c.name) === id)
  const banners = Object.values(facts.banner).filter((b) => b.kind === 'character' && b.featured.some((n) => slug(n) === id))
  const name = character?.name ?? announced?.name ?? banners[0]?.featured.find((n) => slug(n) === id)
  if (!name || (!announced && !banners.length)) return null
  return {
    id, name, character, announced, banners,
    art: character?.art ?? portraits[id] ?? null,
    path: character?.path ?? announced?.path ?? null,
    element: character?.element ?? announced?.element ?? null,
    rarity: character?.rarity ?? announced?.rarity ?? null,
  }
}

export function phases(from: From, now: number): Phase[] {
  const all = new Map<string, Phase>()
  for (const b of Object.values(from.facts.banner)) {
    if (b.end && moment(b.end, 'end') <= now) continue
    const state = b.start ? (moment(b.start, 'start') <= now ? 'now' : 'next') : 'open'
    const key = `${b.start}|${b.end}|${b.start ? '' : b.version}`
    const p = all.get(key) ?? { key, start: b.start, end: b.end, version: b.version, collaboration: false, people: [], lightCones: [], state }
    all.set(key, p)
    p.version ??= b.version
    p.collaboration ||= b.collaboration
    if (b.kind === 'lightCone') p.lightCones.push(...b.featured.filter((n) => !p.lightCones.includes(n)))
    else for (const n of b.featured) {
      const who = person(from, slug(n))
      if (who && !p.people.some((x) => x.id === who.id)) p.people.push(who)
    }
  }
  const at = (p: Phase) => (p.state === 'now' ? (p.end ? moment(p.end, 'end') : Infinity) : p.start ? moment(p.start, 'start') : Infinity)
  const order = { now: 0, next: 1, open: 2 }
  return [...all.values()].sort((a, b) => order[a.state] - order[b.state] || at(a) - at(b))
}

/** Announced, but not on any banner we know of. */
export function undated(from: From): Person[] {
  const on = new Set(Object.values(from.facts.banner).filter((b) => b.kind === 'character').flatMap((b) => b.featured.map(slug)))
  return Object.keys(from.facts.character).filter((id) => !on.has(id)).flatMap((id) => {
    const p = person(from, id)
    // someone who has arrived in the game data was announced a while ago
    return p && !p.character ? [p] : []
  })
}

/** New in this version, or back again. */
export const isRerun = (p: Person, version: string | null) => !!p.character?.release && !!version && p.character.release !== version
export const names = (list: string[]) => (list.length < 2 ? list.join('') : `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}`)
