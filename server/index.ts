import { existsSync } from 'node:fs'
import { serve } from '@hono/node-server'
import { createApp } from './app.ts'
import { config } from './config.ts'
import { Game } from './game.ts'
import { Roster } from './roster.ts'

const game = new Game(config)
const roster = new Roster(config.database, config.backups)
roster.move(game.replaced)

const app = createApp({ config, game, roster, serveApp: existsSync('dist/index.html') })
const server = serve({ fetch: app.fetch, port: config.port, hostname: '127.0.0.1' }, () => {
  console.log(process.env.API_ONLY ? `Server ready on port ${config.port}` : `\nPull planner is running: http://127.0.0.1:${config.port}\n`)
  if (!game.data) console.log('There is no character data yet. Run `npm run sync` once, then start again.\n')
})
server.on('error', (e: NodeJS.ErrnoException) => {
  console.error(e.code === 'EADDRINUSE' ? `Port ${config.port} is already in use. Is the pull planner already running?` : e.message)
  process.exit(1)
})
for (const signal of ['SIGINT', 'SIGTERM'] as const)
  process.on(signal, () => {
    roster.close()
    process.exit(0)
  })
