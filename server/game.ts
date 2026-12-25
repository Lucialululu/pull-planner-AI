import { existsSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { z } from 'zod'
import type { Art, Character, State } from '../shared/schema.ts'
import type { Config } from './config.ts'

/** The parts of the downloaded data that we use. Anything else in it is ignored. */
export const RawCharacters = z.record(z.string(), z.object({ id: z.string().regex(/^\d+$/), name: z.string().min(1), rarity: z.int().min(4).max(5), path: z.string(), element: z.string() }))
export const RawNames = z.record(z.string(), z.object({ name: z.string().min(1) }))
export const Info = z.object({ version: z.string(), synced: z.string() })
const Releases = z.object({ versions: z.record(z.string(), z.string()) })
const Extra = z.object({ characters: z.array(z.object({ id: z.string(), name: z.string(), path: z.string(), element: z.string(), rarity: z.int(), release: z.string() })) })

const read = <T>(file: string, schema: z.ZodType<T>) => schema.parse(JSON.parse(readFileSync(file, 'utf8')))

export type Known = Omit<Character, 'art' | 'other' | 'ownArt'> & { twin?: string }

/**
 * The characters, from the downloaded data and our notes. The data holds two
 * Trailblazers per path (an odd ID and the even one after it); they become one
 * entry under the odd ID.
 */
export class Game {
  private config: Config
  private known: Known[] = []
  data: State['data'] = null
  private noted: Record<string, string> = {}
  /** announced characters that are playable by now, but not in the data yet */
  extra: () => Known[] = () => []

  constructor(config: Config) {
    this.config = config
    this.load()
  }

  load() {
    const { game, notes } = this.config
    this.known = []
    this.noted = {}
    this.data = null
    if (!existsSync(join(game, 'info.json'))) return
    this.data = read(join(game, 'info.json'), Info)
    const paths = read(join(game, 'paths.json'), RawNames)
    const elements = read(join(game, 'elements.json'), RawNames)
    const releases = read(join(notes, 'releases.json'), Releases).versions
    for (const c of Object.values(read(join(game, 'characters.json'), RawCharacters))) {
      const trailblazer = c.name.includes('{NICKNAME}')
      if (trailblazer && Number(c.id) % 2 === 0) continue
      this.known.push({
        id: c.id,
        name: trailblazer ? 'Trailblazer' : c.name.replace(/\s*•\s*/g, ' • '),
        path: paths[c.path]?.name ?? c.path,
        element: elements[c.element]?.name ?? c.element,
        rarity: c.rarity,
        release: releases[c.id] ?? null,
        ...(trailblazer && { twin: String(Number(c.id) + 1) }),
      })
    }
    for (const c of read(join(notes, 'characters.json'), Extra).characters) {
      const official = this.same(c)
      if (official) {
        this.noted[c.id] = official.id
        official.release ??= c.release
      } else this.known.push(c)
    }
  }

  private same(c: Known) {
    return this.known.find((k) => k.name === c.name && k.path === c.path)
  }

  /** IDs from our notes and announcements that now have an official one */
  get replaced(): Record<string, string> {
    const extra = this.extra().flatMap((c) => { const k = this.same(c); return k && k.id !== c.id ? [[c.id, k.id]] : [] })
    return { ...this.noted, ...Object.fromEntries(extra) }
  }

  private everyone(): Known[] {
    return this.data ? [...this.known, ...this.extra().filter((c) => !this.same(c))] : []
  }

  has(id: string) {
    return this.everyone().some((c) => c.id === id)
  }

  /** The file behind an art address; pictures added by hand win. */
  artFile(id: string, size: string): string | null {
    for (const dir of [this.config.ownArt, this.config.art]) {
      const file = join(dir, `${id}-${size}.webp`)
      if (existsSync(file)) return file
    }
    return null
  }

  art(id: string): Art | null {
    const at = (size: string) => {
      const file = this.artFile(id, size)
      // the time in the address lets browsers keep pictures until they change
      return file && `/api/art/${id}/${size}.webp?v=${Math.round(statSync(file).mtimeMs)}`
    }
    const card = at('card')
    const full = at('full')
    return card && full ? { card, full } : null
  }

  characters(): Character[] {
    return this.everyone().map(({ twin, ...c }) => ({
      ...c,
      art: this.art(c.id),
      ownArt: existsSync(join(this.config.ownArt, `${c.id}-card.webp`)),
      ...(twin && { other: this.art(twin) }),
    }))
  }
}
