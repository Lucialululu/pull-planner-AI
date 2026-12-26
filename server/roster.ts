import { mkdirSync, readdirSync, rmSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { Advice } from './advice.ts'
import { Facts } from './facts.ts'
import { Teams } from './teams.ts'
import { Entry, ExportFile, NO_ENTRY, NO_PULLS, NO_SETTINGS, Pulls, Settings, type EntryChange } from '../shared/schema.ts'

const KEEP_BACKUPS = 20
type Row = { id: string; owned: number; eidolon: number; signature: number; build: string | null; added: string | null }

/** My account: which characters I own, my pulls and settings. */
export class Roster {
  private db: DatabaseSync
  private backups: string
  facts: Facts
  advice: Advice
  teams: Teams

  constructor(file: string, backups: string) {
    mkdirSync(dirname(file), { recursive: true })
    this.backups = backups
    this.db = new DatabaseSync(file)
    // the page and the command-line tool may use it at the same time
    this.db.exec(`
      PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000;
      CREATE TABLE IF NOT EXISTS roster (
        id TEXT PRIMARY KEY,
        owned INTEGER NOT NULL DEFAULT 0,
        eidolon INTEGER NOT NULL DEFAULT 0 CHECK (eidolon BETWEEN 0 AND 6),
        signature INTEGER NOT NULL DEFAULT 0,
        build TEXT,
        added TEXT
      ) STRICT;
      CREATE TABLE IF NOT EXISTS kept (key TEXT PRIMARY KEY, value TEXT NOT NULL) STRICT;
      CREATE TABLE IF NOT EXISTS facts (type TEXT NOT NULL, id TEXT NOT NULL, value TEXT NOT NULL, PRIMARY KEY (type, id)) STRICT;
    `)
    this.facts = new Facts(this.db, this)
    this.advice = new Advice(this.db)
    this.teams = new Teams(this.db)
  }

  all(): Record<string, Entry> {
    const rows = this.db.prepare('SELECT * FROM roster').all() as Row[]
    return Object.fromEntries(rows.map(({ id, ...r }) => [id, Entry.parse({ ...r, owned: !!r.owned, signature: !!r.signature })]))
  }

  get(id: string): Entry {
    return this.all()[id] ?? NO_ENTRY
  }

  /** Changes one character. Details stay when it is no longer owned, so a wrong click loses nothing. */
  change(id: string, change: EntryChange): Entry {
    const before = this.get(id)
    const next = { ...before, ...change }
    if (next.owned && !before.added) next.added = new Date().toISOString()
    this.write(id, next)
    return next
  }

  private write(id: string, e: Entry) {
    this.db
      .prepare('INSERT OR REPLACE INTO roster (id, owned, eidolon, signature, build, added) VALUES (?, ?, ?, ?, ?, ?)')
      .run(id, Number(e.owned), e.eidolon, Number(e.signature), e.build, e.added)
  }

  kept<T>(key: string, schema: { parse: (v: unknown) => T }, empty: T): T {
    const row = this.db.prepare('SELECT value FROM kept WHERE key = ?').get(key) as { value: string } | undefined
    return row ? schema.parse(JSON.parse(row.value)) : empty
  }
  keep(key: string, value: unknown) {
    this.db.prepare('INSERT OR REPLACE INTO kept (key, value) VALUES (?, ?)').run(key, JSON.stringify(value))
  }

  get pulls(): Pulls {
    return this.kept('pulls', Pulls, NO_PULLS)
  }
  set pulls(p: Pulls) {
    this.keep('pulls', p)
  }
  get settings(): Settings {
    return this.kept('settings', Settings, NO_SETTINGS)
  }
  set settings(s: Settings) {
    this.keep('settings', s)
  }

  export(): ExportFile {
    return { app: 'pull-planner', format: 1, exported: new Date().toISOString(), roster: this.all(), pulls: this.pulls, settings: this.settings, facts: this.facts.all(), advice: this.advice.all(), teams: this.teams.all().map(({ key: _, ...t }) => t) }
  }

  /** Replaces everything with the contents of an export file, after a backup. All or nothing. */
  import(file: ExportFile) {
    this.backup()
    this.together(() => {
      this.db.exec('DELETE FROM roster')
      for (const [id, e] of Object.entries(file.roster)) this.write(id, e)
      this.pulls = file.pulls
      this.settings = file.settings
      if (file.facts) this.facts.replace(file.facts)
      if (file.advice) this.advice.replace(file.advice)
      if (file.teams) this.teams.replace(file.teams)
    })
  }

  /** Moves records to new IDs, for characters that got their official one. */
  move(ids: Record<string, string>) {
    const all = this.all()
    const moves = Object.entries(ids).filter(([from]) => all[from])
    if (!moves.length) return
    this.backup()
    this.together(() => {
      for (const [from, to] of moves) {
        if (!all[to]?.owned) this.write(to, all[from])
        this.db.prepare('DELETE FROM roster WHERE id = ?').run(from)
      }
    })
  }

  together(work: () => void) {
    this.db.exec('BEGIN IMMEDIATE')
    try {
      work()
      this.db.exec('COMMIT')
    } catch (e) {
      this.db.exec('ROLLBACK')
      throw e
    }
  }

  backup(): string {
    mkdirSync(this.backups, { recursive: true })
    const file = join(this.backups, `roster-${new Date().toISOString().replace(/[:.]/g, '-')}.db`)
    this.db.prepare('VACUUM INTO ?').run(file)
    const old = readdirSync(this.backups).filter((f) => /^roster-.*\.db$/.test(f)).sort().slice(0, -KEEP_BACKUPS)
    for (const f of old) rmSync(join(this.backups, f))
    return file
  }

  close() {
    this.db.close()
  }
}
