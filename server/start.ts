import { existsSync } from 'node:fs'
import { serve } from '@hono/node-server'
import { createApp } from './app.ts'
import type { askClaude } from './claude.ts'
import type { Config } from './config.ts'
import { Game } from './game.ts'
import { Jobs } from './jobs.ts'
import { Roster } from './roster.ts'

/** Starts the server on this computer only. The rest is for video/server.ts: `ask` stands in for Claude, `end` tidies up after the last moment. */
export function start(config: Config, { name = 'Pull planner', ask, fill, end }: { name?: string; ask?: typeof askClaude; fill?: (roster: Roster) => void; end?: () => void } = {}) {
  const game = new Game(config)
  const roster = new Roster(config.database, config.backups)
  game.extra = () => roster.facts.playable()
  roster.move(game.replaced)
  fill?.(roster)
  const jobs = new Jobs(roster)

  const app = createApp({ config, game, roster, jobs, ask, serveApp: existsSync('dist/index.html') })
  const server = serve({ fetch: app.fetch, port: config.port, hostname: '127.0.0.1' }, () => {
    console.log(process.env.API_ONLY ? `Server ready on port ${config.port}` : `\n${name} is running: http://127.0.0.1:${config.port}\n`)
    if (!game.data) console.log('There is no character data yet. Run `npm run sync` once, then start again.\n')
  })
  const stop = (code: number) => {
    jobs.cancel()
    roster.close()
    end?.()
    process.exit(code)
  }
  server.on('error', (e: NodeJS.ErrnoException) => {
    console.error(e.code === 'EADDRINUSE' ? `Port ${config.port} is already in use. Is the pull planner already running?` : e.message)
    stop(1)
  })
  for (const signal of ['SIGINT', 'SIGTERM'] as const) process.on(signal, () => stop(0))
}
