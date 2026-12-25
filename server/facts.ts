import type { DatabaseSync } from 'node:sqlite'
import { z } from 'zod'
import { changeKey, FACTS, Facts as All, moment, NO_FACTS, Review, slug, type FactType } from '../shared/facts.ts'
import type { Known } from './game.ts'
import type { Roster } from './roster.ts'

const Updated = z.iso.datetime().nullable()

/** Banners, announced characters and news, and the proposals that wait for my answer. */
export class Facts {
  private db: DatabaseSync
  private roster: Roster

  constructor(db: DatabaseSync, roster: Roster) {
    this.db = db
    this.roster = roster
  }

  all(): All {
    const all = structuredClone(NO_FACTS) as Record<FactType, Record<string, unknown>>
    const rows = this.db.prepare('SELECT type, id, value FROM facts').all() as { type: FactType; id: string; value: string }[]
    for (const r of rows) all[r.type][r.id] = FACTS[r.type].parse(JSON.parse(r.value))
    return all as All
  }

  private put(type: FactType, id: string, value: unknown) {
    this.db.prepare('INSERT OR REPLACE INTO facts (type, id, value) VALUES (?, ?, ?)').run(type, id, JSON.stringify(FACTS[type].parse(value)))
  }

  remove(type: FactType, id: string) {
    return this.db.prepare('DELETE FROM facts WHERE type = ? AND id = ?').run(type, id).changes > 0
  }

  /** Part of an import, which has made its backup already. */
  replace(facts: All) {
    this.db.exec('DELETE FROM facts')
    for (const type of Object.keys(facts) as FactType[]) for (const [id, v] of Object.entries(facts[type])) this.put(type, id, v)
  }

  get review(): Review | null {
    return this.roster.kept('review', Review.nullable(), null)
  }
  set review(r: Review | null) {
    this.roster.keep('review', r)
  }
  get updated(): string | null {
    return this.roster.kept('updated', Updated, null)
  }
  set updated(when: string | null) {
    this.roster.keep('updated', when)
  }

  /** Saves the proposals I accept and drops the ones I reject. The first one accepted makes a backup. */
  answer(accept: string[], reject: string[]) {
    const review = this.review
    if (!review) return
    const wanted = review.changes.filter((c) => accept.includes(changeKey(c)))
    if (wanted.length && !review.saved) {
      this.roster.backup()
      review.saved = true
    }
    const done = new Set([...accept, ...reject])
    this.roster.together(() => {
      for (const c of wanted) {
        if (c.value) this.put(c.type, c.id, c.value)
        else this.remove(c.type, c.id)
      }
      const left = review.changes.filter((c) => !done.has(changeKey(c)))
      this.review = left.length ? { ...review, changes: left } : null
    })
  }

  /** Announced characters whose banner has begun. They can be marked as owned before the game data has them. */
  playable(now = Date.now()): Known[] {
    const { banner, character } = this.all()
    const out = new Set(Object.values(banner).filter((b) => b.kind === 'character' && b.start && moment(b.start, 'start') <= now).flatMap((b) => b.featured.map(slug)))
    return Object.entries(character).flatMap(([id, c]) => (c.path && c.element && c.rarity && out.has(id) ? [{ id, name: c.name, path: c.path, element: c.element, rarity: c.rarity, release: c.version }] : []))
  }
}
