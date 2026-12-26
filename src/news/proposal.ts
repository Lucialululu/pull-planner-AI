import type { Change } from '../../shared/facts.ts'
import { date } from './time.ts'

/** Words for proposed changes, the same in the page and on the command line. */
export const LABELS: Record<string, string> = {
  featured: 'Featured', fourStars: 'Also raised', version: 'Version', start: 'Begins', end: 'Ends', collaboration: 'Collaboration', counter: 'Pity', signatureOf: 'Signature of',
  name: 'Name', path: 'Path', element: 'Element', rarity: 'Stars', kit: 'Abilities', notes: 'Known',
  title: 'Title', summary: 'Summary', date: 'Date', reliability: 'Reliability', reason: 'Why', outcome: 'Outcome',
}
const KIT = { none: 'Not published', partly: 'Partly published', full: 'Published' } as Record<string, string>

/** Null when it is not known. */
export function inWords(field: string, v: unknown): string | null {
  if (v === null || v === undefined || (Array.isArray(v) && !v.length)) return null
  if (field === 'start' || field === 'end' || field === 'date') return date(String(v))
  if (field === 'collaboration') return v ? 'Yes' : 'No'
  if (field === 'counter') return v === 'own' ? 'Counted separately' : 'Shared with normal banners'
  if (field === 'kit') return KIT[String(v)]
  if (field === 'notes') return (v as { text: string }[]).map((n) => n.text).join(' ')
  if (Array.isArray(v)) return v.join(', ')
  if (field === 'reliability' || field === 'outcome') return String(v)[0].toUpperCase() + String(v).slice(1)
  return String(v)
}

export function title(c: Change, value: Change['value']) {
  const what = c.type === 'banner' ? 'banner' : c.type === 'character' ? 'character' : (value as { kind?: string } | null)?.kind === 'leak' ? 'leak' : 'announcement'
  const name = !value ? c.id : 'featured' in value ? `${value.featured.join(', ')}${value.kind === 'lightCone' ? ', light cone' : ''}` : 'name' in value ? value.name : value.title
  return { what, name }
}

const eq = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
const empty = (v: unknown) => v === null || v === false || v === 'open' || (Array.isArray(v) && !v.length)
/** The fields worth showing: what is different, or of a new entry what is filled in, without its name again. */
export function fieldsOf(value: Record<string, unknown> | null, old: Record<string, unknown> | undefined): string[] {
  const heading = ['name', 'title', ...(value && 'featured' in value && (value.featured as string[]).length === 1 ? ['featured'] : [])]
  return value ? Object.keys(LABELS).filter((f) => f in value && (old ? !eq(value[f], old[f]) : !empty(value[f]) && !heading.includes(f))) : []
}
