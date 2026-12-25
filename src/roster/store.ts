import { create } from 'zustand'
import { NO_ENTRY, NO_PULLS, NO_SETTINGS, type Character, type Entry, type EntryChange, type ExportFile, type Pulls, type Settings, type State } from '../../shared/schema.ts'

type Store = State & {
  status: 'loading' | 'ready' | 'offline'
  /** the last thing that went wrong, shown until dismissed */
  problem: string | null
  filters: Filters
  load: () => Promise<void>
  change: (id: string, change: EntryChange) => Promise<void>
  setPulls: (p: Pulls) => void
  setSettings: (s: Settings) => Promise<void>
  addArt: (id: string, file: Blob) => Promise<void>
  removeArt: (id: string) => Promise<void>
  importFile: (file: ExportFile) => Promise<void>
  filter: (f: Partial<Filters>) => void
  dismiss: () => void
}
export type Filters = { text: string; path: string; element: string; rarity: string; owned: string }
export const NO_FILTERS: Filters = { text: '', path: '', element: '', rarity: '', owned: '' }

async function send<T>(method: string, path: string, body?: unknown): Promise<T> {
  let r: Response
  try {
    r = await fetch(path, { method, body: body instanceof Blob ? body : body === undefined ? undefined : JSON.stringify(body) })
  } catch {
    throw new Error('The server is not running. Start it with npm start.')
  }
  const answer = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(answer.error ?? `The server answered ${r.status}.`)
  return answer as T
}

// changes to one thing are sent in order, so the last click always wins
const lines = new Map<string, Promise<unknown>>()
function inLine<T>(key: string, work: () => Promise<T>): Promise<T> {
  const next = (lines.get(key) ?? Promise.resolve()).catch(() => {}).then(work)
  lines.set(key, next)
  return next
}

let pullsTimer: ReturnType<typeof setTimeout> | undefined
let pullsWaiting: Pulls | null = null

export const useRoster = create<Store>((set, get) => {
  const fail = (e: unknown) => set({ problem: (e as Error).message })
  const savePulls = () => {
    clearTimeout(pullsTimer)
    const p = pullsWaiting
    pullsWaiting = null
    if (p) inLine('pulls', () => send('PUT', '/api/pulls', p)).catch(fail)
  }
  // nothing typed just before closing the page is lost
  window.addEventListener('pagehide', () => {
    if (pullsWaiting) void fetch('/api/pulls', { method: 'PUT', body: JSON.stringify(pullsWaiting), keepalive: true })
    pullsWaiting = null
  })
  const replace = (c: Character) => set((s) => ({ characters: s.characters.map((x) => (x.id === c.id ? c : x)) }))

  return {
    characters: [], roster: {}, pulls: NO_PULLS, settings: NO_SETTINGS, data: null,
    status: 'loading', problem: null, filters: NO_FILTERS,
    load: async () => {
      try {
        set({ ...(await send<State>('GET', '/api/state')), status: 'ready' })
      } catch (e) {
        set({ status: 'offline', problem: (e as Error).message })
      }
    },
    change: async (id, change) => {
      const before = get().roster[id]
      const next: Entry = { ...(before ?? NO_ENTRY), ...change }
      if (next.owned && !next.added) next.added = new Date().toISOString()
      set((s) => ({ roster: { ...s.roster, [id]: next } }))
      try {
        await inLine(id, () => send('PATCH', `/api/roster/${id}`, change))
      } catch (e) {
        // back to what is really saved
        fail(e)
        await send<State>('GET', '/api/state').then((s) => set({ roster: s.roster }), () => set((s) => ({ roster: { ...s.roster, [id]: before ?? NO_ENTRY } })))
      }
    },
    setPulls: (pulls) => {
      set({ pulls })
      pullsWaiting = pulls
      clearTimeout(pullsTimer)
      pullsTimer = setTimeout(savePulls, 400)
    },
    setSettings: async (settings) => {
      const before = get().settings
      set({ settings })
      await inLine('settings', () => send('PUT', '/api/settings', settings)).catch((e) => { set({ settings: before }); fail(e) })
    },
    addArt: async (id, file) => {
      await send<Character>('PUT', `/api/art/${id}`, file).then(replace).catch(fail)
    },
    removeArt: async (id) => {
      await send<Character>('DELETE', `/api/art/${id}`).then(replace).catch(fail)
    },
    importFile: async (file) => {
      clearTimeout(pullsTimer)
      pullsWaiting = null
      await send('POST', '/api/import', file)
      await get().load()
    },
    filter: (f) => set((s) => ({ filters: { ...s.filters, ...f } })),
    dismiss: () => set({ problem: null }),
  }
})

export const entryOf = (roster: Record<string, Entry>, id: string) => roster[id] ?? NO_ENTRY

/** The picture to show; the Trailblazer has two. */
export const artOf = (c: Character, settings: Settings) => (settings.trailblazer === 'b' && c.other ? c.other : c.art)

const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
export function matches(c: Character, e: Entry, f: Filters) {
  return (
    (!f.text || plain(c.name).includes(plain(f.text.trim()))) &&
    (!f.path || c.path === f.path) &&
    (!f.element || c.element === f.element) &&
    (!f.rarity || c.rarity === Number(f.rarity)) &&
    (!f.owned || e.owned === (f.owned === 'yes'))
  )
}
/** Newest release first; unknown versions count as the very newest. */
export function byRelease(a: Character, b: Character) {
  const v = (c: Character) => (c.release === null ? Infinity : c.release.split('.').reduce((n, x) => n * 100 + Number(x), 0))
  return (v(b) === v(a) ? 0 : v(b) - v(a)) || a.name.localeCompare(b.name)
}
