import { readFile } from 'node:fs/promises'
import { serveStatic } from '@hono/node-server/serve-static'
import { Hono } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { secureHeaders } from 'hono/secure-headers'
import { z } from 'zod'
import { EntryChange, ExportFile, Id, Pulls, Settings, type State } from '../shared/schema.ts'
import { removeArt, saveArt } from './art.ts'
import type { Config } from './config.ts'
import type { Game } from './game.ts'
import type { Roster } from './roster.ts'

const MB = 1024 * 1024

export function createApp({ config, game, roster, serveApp }: { config: Config; game: Game; roster: Roster; serveApp: boolean }) {
  const app = new Hono()
  app.use(secureHeaders({ referrerPolicy: 'no-referrer' }))

  // only pages served from this computer may talk to the server
  app.use(async (c, next) => {
    const host = c.req.header('host') ?? ''
    if (!/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(host)) return c.json({ error: 'This server only answers on this computer.' }, 403)
    const origin = c.req.header('origin')
    if (origin && origin !== `http://${host}`) return c.json({ error: 'Requests from other websites are refused.' }, 403)
    const site = c.req.header('sec-fetch-site')
    if (c.req.path.startsWith('/api/') && site && site !== 'same-origin' && site !== 'none') return c.json({ error: 'Requests from other websites are refused.' }, 403)
    await next()
  })

  app.onError((e, c) => {
    if (e instanceof z.ZodError) return c.json({ error: 'That is not valid.', details: z.prettifyError(e) }, 400)
    if (e instanceof SyntaxError) return c.json({ error: 'That is not valid JSON.' }, 400)
    if ('getResponse' in e) return (e as { getResponse(): Response }).getResponse()
    console.error(e)
    return c.json({ error: 'Something went wrong on the server.' }, 500)
  })
  const limit = (mb: number) => bodyLimit({ maxSize: mb * MB, onError: (c) => c.json({ error: `That file is too large. The limit is ${mb} MB.` }, 413) })
  const known = (id: string) => Id.safeParse(id).success && game.has(id)

  app.get('/api/state', (c) => {
    c.header('Cache-Control', 'no-store')
    const state: State = { characters: game.characters(), roster: roster.all(), pulls: roster.pulls, settings: roster.settings, data: game.data }
    return c.json(state)
  })

  app.patch('/api/roster/:id', limit(1), async (c) => {
    const id = c.req.param('id')
    if (!known(id)) return c.json({ error: 'There is no such character.' }, 404)
    return c.json(roster.change(id, EntryChange.parse(await c.req.json())))
  })
  app.put('/api/pulls', limit(1), async (c) => c.json((roster.pulls = Pulls.parse(await c.req.json()))))
  app.put('/api/settings', limit(1), async (c) => c.json((roster.settings = Settings.parse(await c.req.json()))))

  app.get('/api/export', (c) => {
    const file = roster.export()
    c.header('Cache-Control', 'no-store')
    c.header('Content-Disposition', `attachment; filename="hsr-export-${file.exported.slice(0, 10)}.json"`)
    return c.body(JSON.stringify(file, null, 2), 200, { 'Content-Type': 'application/json' })
  })
  app.post('/api/import', limit(5), async (c) => {
    roster.import(ExportFile.parse(await c.req.json()))
    roster.move(game.replaced)
    return c.json({ ok: true })
  })

  app.get('/api/art/:id/:file', async (c) => {
    const size = /^(card|full)\.webp$/.exec(c.req.param('file'))?.[1]
    const id = c.req.param('id')
    const file = size && Id.safeParse(id).success ? game.artFile(id, size) : null
    if (!file) return c.json({ error: 'There is no picture.' }, 404)
    return c.body(new Uint8Array(await readFile(file)), 200, { 'Content-Type': 'image/webp', 'Cache-Control': 'private, max-age=31536000, immutable' })
  })
  app.put('/api/art/:id', limit(40), async (c) => {
    const id = c.req.param('id')
    if (!known(id)) return c.json({ error: 'There is no such character.' }, 404)
    try {
      await saveArt(Buffer.from(await c.req.arrayBuffer()), config.ownArt, id)
    } catch {
      return c.json({ error: 'That file could not be read as a picture.' }, 422)
    }
    return c.json(game.characters().find((x) => x.id === id))
  })
  app.delete('/api/art/:id', async (c) => {
    const id = c.req.param('id')
    if (!known(id)) return c.json({ error: 'There is no such character.' }, 404)
    await removeArt(config.ownArt, id)
    return c.json(game.characters().find((x) => x.id === id))
  })
  app.all('/api/*', (c) => c.json({ error: 'Not found.' }, 404))

  if (serveApp) {
    app.use('/assets/*', async (c, next) => {
      await next()
      if (c.res.ok) c.header('Cache-Control', 'public, max-age=31536000, immutable')
    })
    app.use('*', serveStatic({ root: 'dist' }))
    app.get('*', serveStatic({ path: 'dist/index.html' }))
  }
  return app
}
