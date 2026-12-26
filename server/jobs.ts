import { z } from 'zod'
import type { Job, Task } from '../shared/facts.ts'
import { ClaudeProblem } from './claude.ts'
import type { Roster } from './roster.ts'

const Busy = z.object({ pid: z.int() }).nullable()
const alive = (pid: number) => { try { process.kill(pid, 0); return true } catch { return false } }
export type Running = Job & { state: 'running' }

/** The one place where Claude is put to work: one job at a time, also between the app and the command line. */
export class Jobs {
  job: Job = { state: 'idle' }
  private roster: Roster
  private stop: AbortController | null = null
  private running: Promise<void> = Promise.resolve()

  constructor(roster: Roster) {
    this.roster = roster
  }

  /** False when something is going on already. `work` says itself how far it is. */
  start(task: Task, work: (signal: AbortSignal, job: Running) => Promise<void>): boolean {
    const other = this.roster.kept('busy', Busy, null)
    if (this.stop || (other && other.pid !== process.pid && alive(other.pid))) return false
    const stop = (this.stop = new AbortController())
    const job: Running = { ...task, state: 'running', started: new Date().toISOString(), step: 'Starting Claude Code', pages: 0 }
    this.job = job
    this.roster.keep('busy', { pid: process.pid })
    this.running = work(stop.signal, job).then(
      () => { if (!stop.signal.aborted) this.job = { state: 'idle' } },
      (e) => {
        if (stop.signal.aborted) return
        if (!(e instanceof ClaudeProblem)) console.error(e)
        this.job = { ...task, state: 'failed', message: e instanceof ClaudeProblem ? e.message : 'The answer could not be used. Try again.' }
      },
    ).finally(() => { if (this.stop === stop) this.free() })
    return true
  }

  private free() {
    this.stop = null
    this.roster.keep('busy', null)
  }

  /** Resolves when the present job is over, whichever way. */
  done() {
    return this.running
  }

  cancel() {
    if (this.stop) {
      this.stop.abort(new Error('cancelled'))
      this.free()
    }
    this.job = { state: 'idle' }
  }
}
