import type { DatabaseSync } from 'node:sqlite'
import { current, Team, type MyTeam } from '../shared/teams.ts'

/** The teams I put together, oldest first. */
export class Teams {
  private db: DatabaseSync

  constructor(db: DatabaseSync) {
    this.db = db
    db.exec('CREATE TABLE IF NOT EXISTS teams (key INTEGER PRIMARY KEY AUTOINCREMENT, value TEXT NOT NULL) STRICT')
  }

  all(characters: { id: string; name: string }[] = []): MyTeam[] {
    return (this.db.prepare('SELECT key, value FROM teams ORDER BY key').all() as { key: number; value: string }[]).map((r) => {
      const t = Team.parse(JSON.parse(r.value))
      return { key: r.key, ...t, members: [...new Set(t.members.map((id) => current(id, characters)))] }
    })
  }
  add(t: Team): number {
    return Number(this.db.prepare('INSERT INTO teams (value) VALUES (?)').run(JSON.stringify(Team.parse(t))).lastInsertRowid)
  }
  change(key: number, t: Team): boolean {
    return this.db.prepare('UPDATE teams SET value = ? WHERE key = ?').run(JSON.stringify(Team.parse(t)), key).changes > 0
  }
  remove(key: number): boolean {
    return this.db.prepare('DELETE FROM teams WHERE key = ?').run(key).changes > 0
  }
  /** Part of an import, which has made its backup already. */
  replace(list: Team[]) {
    this.db.exec('DELETE FROM teams')
    for (const t of list) this.add(t)
  }
}
