import { askClaude, type Answer, type Ask } from './claude.ts'
import type { Jobs } from './jobs.ts'
import type { Roster } from './roster.ts'
import { prompt, propose, replySchema, SYSTEM } from './update.ts'

/** Looks for news with Claude. The result waits for my review; nothing else is saved. False when Claude is busy. */
export function startUpdate(jobs: Jobs, roster: Roster, ask: (ask: Ask) => Promise<Answer> = askClaude): boolean {
  return jobs.start({ kind: 'update', name: 'Looking for news', path: '/update' }, async (signal, job) => {
    const { facts, settings } = roster
    const { value, seen } = await ask({
      model: settings.model, system: SYSTEM, prompt: prompt(facts.all()), schema: replySchema(), web: true, signal, minutes: 15,
      onTool: (name, input) => {
        if (name === 'WebSearch') job.step = `Searching for “${String(input.query).slice(0, 90)}”`
        else if (name === 'WebFetch') {
          job.pages++
          try { job.step = `Reading ${new URL(String(input.url)).hostname.replace(/^www\./, '')}` } catch { /* it will fail by itself */ }
        }
      },
    })
    if (signal.aborted) return
    const review = propose(value, facts.all(), seen)
    facts.updated = review.made
    facts.review = review.changes.length || review.refused.length ? review : null
  })
}
