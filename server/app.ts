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
import type { Updater } from './updater.ts'
import { FactType } from '../shared/facts.ts'

const MB = 1024 * 1024

export function createApp({ config, game, roster, updater, serveApp }: { config: Config; game: Game; roster: Roster; updater: Updater; serveApp: boolean }) {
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
  // someone who is only announced can already get a picture, but not be owned
  const announced = (id: string) => Id.safeParse(id).success && id in roster.facts.all().character
  const live = () => ({ facts: roster.facts.all(), updated: roster.facts.updated, job: updater.job, review: roster.facts.review })
  // pictures of those who are only announced
  const portraits = () => Object.fromEntries(Object.keys(roster.facts.all().character).map((id) => [id, game.art(id)]))
  const picture = (id: string) => ({ character: game.characters().find((x) => x.id === id) ?? null, art: game.art(id) })

  app.get('/api/state', (c) => {
    c.header('Cache-Control', 'no-store')
    const state: State = { characters: game.characters(), roster: roster.all(), pulls: roster.pulls, settings: roster.settings, data: game.data, portraits: portraits(), ...live() }
    return c.json(state)
  })

  app.patch('/api/roster/:id', limit(1), async (c) => {
    const id = c.req.param('id')
    if (!known(id)) return c.json({ error: 'There is no such character.' }, 404)
    return c.json(roster.change(id, EntryChange.parse(await c.req.json())))
  })
  app.put('/api/pulls', limit(1), async (c) => c.json((roster.pulls = Pulls.parse(await c.req.json()))))
  app.put('/api/settings', limit(1), async (c) => c.json((roster.settings = Settings.parse(await c.req.json()))))

  // looking for news: one run at a time, and its results wait for my answer
  app.get('/api/update', (c) => {
    c.header('Cache-Control', 'no-store')
    return c.json(live())
  })
  app.post('/api/update', (c) => {
    if (roster.facts.review) return c.json({ error: 'There are still proposed changes to go through.' }, 409)
    if (!updater.start()) return c.json({ error: 'An update is running already.' }, 409)
    return c.json(live())
  })
  app.delete('/api/update', (c) => {
    updater.cancel()
    return c.json(live())
  })
  const Reply = z.strictObject({ accept: z.array(z.string()).max(500), reject: z.array(z.string()).max(500), done: z.boolean().default(false) })
  app.post('/api/review', limit(1), async (c) => {
    const { accept, reject, done } = Reply.parse(await c.req.json())
    roster.facts.answer(accept, reject)
    if (done) roster.facts.review = null
    roster.move(game.replaced)
    return c.json(live())
  })
  app.delete('/api/facts/:type/:id', (c) => {
    const type = FactType.parse(c.req.param('type'))
    if (!roster.facts.remove(type, c.req.param('id'))) return c.json({ error: 'It is already gone.' }, 404)
    return c.json(live())
  })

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
    if (!known(id) && !announced(id)) return c.json({ error: 'There is no such character.' }, 404)
    try {
      await saveArt(Buffer.from(await c.req.arrayBuffer()), config.ownArt, id)
    } catch {
      return c.json({ error: 'That file could not be read as a picture.' }, 422)
    }
    return c.json(picture(id))
  })
  app.delete('/api/art/:id', async (c) => {
    const id = c.req.param('id')
    if (!known(id) && !announced(id)) return c.json({ error: 'There is no such character.' }, 404)
    await removeArt(config.ownArt, id)
    return c.json(picture(id))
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
