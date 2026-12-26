import { create } from 'zustand'
import type { Subject } from '../../shared/advice.ts'
import { changeKey, NO_FACTS, type Change, type FactType, type Task } from '../../shared/facts.ts'
import type { MyTeam, Team } from '../../shared/teams.ts'
import { NO_ENTRY, NO_PULLS, NO_SETTINGS, type Art, type Character, type Entry, type EntryChange, type ExportFile, type Pulls, type Settings, type State } from '../../shared/schema.ts'

type Store = State & {
  status: 'loading' | 'ready' | 'offline'
  /** the last thing that went wrong, shown until dismissed */
  problem: string | null
  filters: Filters
  /** advice that came in while I was on another page */
  ready: Task | null
  load: () => Promise<void>
  change: (id: string, change: EntryChange) => Promise<void>
  /** Takes over what was changed outside this page, such as on the command line. */
  refresh: () => Promise<void>
  setPulls: (p: Pulls) => void
  /** Sends what was typed last without waiting any longer. */
  savePulls: () => Promise<void>
  /** The number of the new team, or null when it could not be saved. */
  addTeam: (t: Team) => Promise<number | null>
  /** Shown at once; saved a moment after the last change. */
  setTeam: (t: MyTeam) => void
  saveTeams: () => Promise<void>
  removeTeam: (key: number) => Promise<void>
  setSettings: (s: Partial<Settings>) => Promise<void>
  /** Looks for news on the web; `follow` keeps asking how far it is. */
  startUpdate: () => Promise<void>
  startAdvice: (type: Subject['type'], id: string) => Promise<void>
  seen: (path: string) => void
  cancelUpdate: () => Promise<void>
  answer: (accept: Change[], reject: Change[], done?: boolean) => Promise<void>
  removeFact: (type: FactType, id: string) => Promise<void>
  addArt: (id: string, file: Blob) => Promise<void>
  removeArt: (id: string) => Promise<void>
  importFile: (file: ExportFile) => Promise<void>
  filter: (f: Partial<Filters>) => void
  dismiss: () => void
}
export type Filters = { text: string; path: string; element: string; rarity: string; owned: string }
export const NO_FILTERS: Filters = { text: '', path: '', element: '', rarity: '', owned: '' }

const OFFLINE = 'The server is not running. Start it with npm start.'
export async function send<T>(method: string, path: string, body?: unknown): Promise<T> {
  let r: Response
  try {
    r = await fetch(path, { method, body: body instanceof Blob ? body : body === undefined ? undefined : JSON.stringify(body) })
  } catch {
    throw new Error(OFFLINE)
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

type Picture = { character: Character | null; art: Art | null }
type Live = Pick<State, 'facts' | 'updated' | 'job' | 'review'>
let cancelled = false
let following: ReturnType<typeof setTimeout> | undefined

let pullsTimer: ReturnType<typeof setTimeout> | undefined
let pullsWaiting: Pulls | null = null
let teamsTimer: ReturnType<typeof setTimeout> | undefined
const teamsWaiting = new Map<number, Team>()

export const useRoster = create<Store>((set, get) => {
  const fail = (e: unknown) => set({ problem: (e as Error).message })
  const offline = (e: unknown) => (e as Error).message === OFFLINE
  const online = () => { if (get().problem === OFFLINE) set({ problem: null }) }
  const savePulls = () => {
    clearTimeout(pullsTimer)
    const p = pullsWaiting
    pullsWaiting = null
    return inLine('pulls', async () => { if (p) await send('PUT', '/api/pulls', p) }).catch((e) => {
      fail(e)
      // it is sent again when I come back to this page
      if (offline(e)) pullsWaiting ??= p
    })
  }
  // nothing typed just before closing the page is lost
  window.addEventListener('pagehide', () => {
    if (pullsWaiting) void fetch('/api/pulls', { method: 'PUT', body: JSON.stringify(pullsWaiting), keepalive: true })
    pullsWaiting = null
    for (const [key, t] of teamsWaiting) void fetch(`/api/teams/${key}`, { method: 'PUT', body: JSON.stringify(t), keepalive: true })
    teamsWaiting.clear()
  })
  const saveTeams = async () => {
    clearTimeout(teamsTimer)
    const all = [...teamsWaiting]
    teamsWaiting.clear()
    await Promise.all(all.map(([key, t]) => inLine(`team ${key}`, () => send('PUT', `/api/teams/${key}`, t)))).catch(async (e) => {
      fail(e)
      if (offline(e)) return all.forEach(([key, t]) => { if (!teamsWaiting.has(key)) teamsWaiting.set(key, t) })
      // back to what is really saved
      await send<State>('GET', '/api/state').then((s) => set({ teams: s.teams }), () => {})
    })
  }
  const replace = (id: string) => ({ character: c, art }: Picture) =>
    set((s) => ({ characters: c ? s.characters.map((x) => (x.id === c.id ? c : x)) : s.characters, portraits: id in s.portraits ? { ...s.portraits, [id]: art } : s.portraits }))
  /** Takes over the news side of things and, while a run is going on, asks again every second. */
  const follow = (live: Live) => {
    clearTimeout(following)
    const before = get().job
    set(live)
    if (before.state === 'running' && before.kind === 'advice' && live.job.state === 'idle' && !cancelled) set({ ready: before })
    cancelled = false
    if (live.job.state !== 'running') return
    following = setTimeout(() => void send<Live>('GET', '/api/update').then(follow, (e) => { set((s) => ({ job: { kind: 'update', name: '', path: '/update', ...s.job, state: 'failed', message: (e as Error).message } })) }), 1000)
  }

  return {
    characters: [], roster: {}, pulls: NO_PULLS, settings: NO_SETTINGS, teams: [], data: null,
    facts: NO_FACTS, portraits: {}, updated: null, job: { state: 'idle' }, review: null,
    status: 'loading', problem: null, filters: NO_FILTERS, ready: null,
    load: async () => {
      try {
        const state = await send<State>('GET', '/api/state')
        set({ ...state, status: 'ready' })
        online()
        follow(state)
      } catch (e) {
        set({ status: 'offline', problem: (e as Error).message })
      }
    },
    refresh: async () => {
      if (get().status === 'offline') return get().load()
      if (get().status !== 'ready') return
      if (pullsWaiting) await savePulls()
      if (teamsWaiting.size) await saveTeams()
      if (pullsWaiting || teamsWaiting.size) return
      const state = await send<State>('GET', '/api/state').catch(() => null)
      if (!state || pullsWaiting || teamsWaiting.size) return
      online()
      const { facts, updated, job, review, ...rest } = state
      // only what is different, so pictures stay as they are
      const now = get() as unknown as Record<string, unknown>
      set(Object.fromEntries(Object.entries({ ...rest, facts }).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(now[k]))))
      follow({ facts: get().facts, updated, job, review })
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
    savePulls,
    addTeam: async (t) => {
      try {
        const team = await send<MyTeam>('POST', '/api/teams', t)
        set((s) => ({ teams: [...s.teams, team] }))
        return team.key
      } catch (e) {
        fail(e)
        return null
      }
    },
    setTeam: ({ key, ...t }) => {
      set((s) => ({ teams: s.teams.map((x) => (x.key === key ? { key, ...t } : x)) }))
      teamsWaiting.set(key, t)
      clearTimeout(teamsTimer)
      teamsTimer = setTimeout(saveTeams, 400)
    },
    saveTeams,
    removeTeam: async (key) => {
      teamsWaiting.delete(key)
      await inLine(`team ${key}`, () => send('DELETE', `/api/teams/${key}`)).then(() => set((s) => ({ teams: s.teams.filter((x) => x.key !== key) }))).catch(fail)
    },
    setSettings: async (part) => {
      const before = get().settings
      const settings = { ...before, ...part }
      set({ settings })
      await inLine('settings', () => send('PUT', '/api/settings', settings)).catch((e) => { set({ settings: before }); fail(e) })
    },
    addArt: async (id, file) => {
      await send<Picture>('PUT', `/api/art/${id}`, file).then(replace(id)).catch(fail)
    },
    removeArt: async (id) => {
      await send<Picture>('DELETE', `/api/art/${id}`).then(replace(id)).catch(fail)
    },
    startUpdate: async () => {
      await send<Live>('POST', '/api/update').then(follow).catch(fail)
    },
    startAdvice: async (type, id) => {
      await Promise.all([savePulls(), saveTeams()])
      await send<Live>('POST', `/api/advice/${type}/${id}`).then(follow).catch(fail)
    },
    seen: (path) => { if (get().ready?.path === path) set({ ready: null }) },
    cancelUpdate: async () => {
      cancelled = true
      await send<Live>('DELETE', '/api/update').then(follow).catch(fail)
    },
    answer: async (accept, reject, done = false) => {
      const answers = { accept: accept.map(changeKey), reject: reject.map(changeKey), done }
      // accepted characters may be playable by now, so the whole state is fetched again
      await inLine('review', () => send('POST', '/api/review', answers)).then(get().load).catch(fail)
    },
    removeFact: async (type, id) => {
      await send<Live>('DELETE', `/api/facts/${type}/${id}`).then(get().load).catch(fail)
    },
    importFile: async (file) => {
      clearTimeout(pullsTimer)
      pullsWaiting = null
      teamsWaiting.clear()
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
