import { slug } from '../../shared/facts.ts'
import type { Art, State } from '../../shared/schema.ts'
import { artOf, entryOf } from '../roster/store'

/** Anyone who can be in a team. */
export type Someone = { id: string; name: string; art: Art | null; kind: string; state: 'mine' | 'missing' | 'announced' }
export const STATE = { mine: 'Yours', missing: 'Not owned yet', announced: 'Not out yet' }

/** Mine first, then the others, then those who are only announced; each by name. */
export function everyone({ characters, roster, settings, facts, portraits }: Pick<State, 'characters' | 'roster' | 'settings' | 'facts' | 'portraits'>): Someone[] {
  const playable: Someone[] = characters.map((c) => ({ id: c.id, name: c.name, art: artOf(c, settings), kind: `${c.path}, ${c.element}`, state: entryOf(roster, c.id).owned ? 'mine' : 'missing' }))
  const there = new Set(characters.map((c) => slug(c.name)))
  const announced: Someone[] = Object.entries(facts.character).filter(([id, a]) => !there.has(id) && !there.has(slug(a.name)) && !characters.some((c) => c.id === id))
    .map(([id, a]) => ({ id, name: a.name, art: portraits[id] ?? null, kind: [a.path, a.element].filter(Boolean).join(', ') || 'Nothing published yet', state: 'announced' }))
  const order = { mine: 0, missing: 1, announced: 2 }
  return [...playable, ...announced].sort((a, b) => order[a.state] - order[b.state] || a.name.localeCompare(b.name))
}
