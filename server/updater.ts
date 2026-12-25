import type { Job } from '../shared/facts.ts'
import { askClaude, ClaudeProblem, type Answer, type Ask } from './claude.ts'
import type { Roster } from './roster.ts'
import { prompt, propose, replySchema, SYSTEM } from './update.ts'

/** Looks for news with Claude, one run at a time. The result waits for my review; nothing else is saved. */
export class Updater {
  job: Job = { state: 'idle' }
  private roster: Roster
  private ask: (ask: Ask) => Promise<Answer>
  private stop: AbortController | null = null

  constructor(roster: Roster, ask = askClaude) {
    this.roster = roster
    this.ask = ask
  }

  /** False when a run is going on already. */
  start(): boolean {
    if (this.stop) return false
    const stop = (this.stop = new AbortController())
    const job = { state: 'running' as const, started: new Date().toISOString(), step: 'Starting Claude Code', pages: 0 }
    this.job = job
    void this.run(stop, job).finally(() => { if (this.stop === stop) this.stop = null })
    return true
  }

  private async run(stop: AbortController, job: Job & { state: 'running' }) {
    const { facts, settings } = this.roster
    try {
      const { value, seen } = await this.ask({
        model: settings.model, system: SYSTEM, prompt: prompt(facts.all()), schema: replySchema(), web: true, signal: stop.signal, minutes: 15,
        onTool: (name, input) => {
          if (name === 'WebSearch') job.step = `Searching for “${String(input.query).slice(0, 90)}”`
          else if (name === 'WebFetch') {
            job.pages++
            try { job.step = `Reading ${new URL(String(input.url)).hostname.replace(/^www\./, '')}` } catch { /* it will fail by itself */ }
          }
        },
      })
      if (stop.signal.aborted) return
      const review = propose(value, facts.all(), seen)
      facts.updated = review.made
      facts.review = review.changes.length || review.refused.length ? review : null
      this.job = { state: 'idle' }
    } catch (e) {
      if (stop.signal.aborted) return
      if (!(e instanceof ClaudeProblem)) console.error(e)
      this.job = { state: 'failed', message: e instanceof ClaudeProblem ? e.message : 'The answer could not be used. Try again.' }
    }
  }

  cancel() {
    this.stop?.abort(new Error('cancelled'))
    this.stop = null
    this.job = { state: 'idle' }
  }
}
