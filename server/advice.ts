import type { DatabaseSync } from 'node:sqlite'
import { Analysis, type Subject } from '../shared/advice.ts'

type Row = { key: number; value: string }

/** Every piece of advice I was given, with its date. */
export class Advice {
  private db: DatabaseSync

  constructor(db: DatabaseSync) {
    this.db = db
    db.exec('CREATE TABLE IF NOT EXISTS advice (key INTEGER PRIMARY KEY, type TEXT NOT NULL, id TEXT NOT NULL, value TEXT NOT NULL) STRICT')
  }

  /** Newest first. */
  of({ type, id }: Subject): (Analysis & { key: number })[] {
    return (this.db.prepare('SELECT key, value FROM advice WHERE type = ? AND id = ? ORDER BY key DESC').all(type, id) as Row[]).map((r) => ({ key: r.key, ...Analysis.parse(JSON.parse(r.value)) }))
  }
  all(): Analysis[] {
    return (this.db.prepare('SELECT key, value FROM advice ORDER BY key').all() as Row[]).map((r) => Analysis.parse(JSON.parse(r.value)))
  }
  add(a: Analysis) {
    this.db.prepare('INSERT INTO advice (type, id, value) VALUES (?, ?, ?)').run(a.subject.type, a.subject.id, JSON.stringify(Analysis.parse(a)))
  }
  like(key: number, like: boolean): boolean {
    const row = this.db.prepare('SELECT key, value FROM advice WHERE key = ?').get(key) as Row | undefined
    if (!row) return false
    this.db.prepare('UPDATE advice SET value = ? WHERE key = ?').run(JSON.stringify({ ...Analysis.parse(JSON.parse(row.value)), like }), key)
    return true
  }
  remove(key: number): boolean {
    return this.db.prepare('DELETE FROM advice WHERE key = ?').run(key).changes > 0
  }
  /** Part of an import, which has made its backup already. */
  replace(list: Analysis[]) {
    this.db.exec('DELETE FROM advice')
    for (const a of list) this.add(a)
  }
}
