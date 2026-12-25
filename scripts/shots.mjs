/**
 * Screenshots of the running dev server, for judging the look.
 * Usage: npm run shots [-- ship room study ...]   Output: screenshots/ (ignored by git)
 */
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright'

const wanted = process.argv.slice(2)
const want = (n) => !wanted.length || wanted.includes(n)
const out = 'screenshots'
const base = process.env.SHOTS_URL ?? 'http://127.0.0.1:5173'
mkdirSync(out, { recursive: true })
const browser = await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] })
let failed = false

async function open(query, viewport = { width: 1440, height: 900 }, options = {}) {
  const page = await browser.newPage({ viewport, deviceScaleFactor: 2, ...options })
  page.on('pageerror', (e) => { failed = true; console.log('[page error]', e.message) })
  page.on('console', (m) => {
    if (m.type() === 'error') { failed = true; console.log('[error]', m.text().slice(0, 1500)) }
    else if (m.text().includes('segments')) console.log(m.text())
  })
  await page.goto(`${base}/${query}`, { waitUntil: 'networkidle' })
  await page.addStyleTag({ content: '[id^="leva"], .leva-c-kWgxhW { display: none !important }' })
  await page.waitForTimeout(3200)
  return page
}
const shot = (page, name) => page.screenshot({ path: `${out}/${name}.png` })

if (want('study')) for (const [name, deg] of [['three-quarter', '52,38'], ['top', '90,45'], ['side', '14,74']]) {
  const p = await open(`?study=${deg}`, { width: 1200, height: 1000 })
  await shot(p, `ship-${name}`)
  await p.close()
}
if (want('ship')) {
  const p = await open('')
  await shot(p, 'ship')
  await p.getByRole('button', { name: 'Board' }).hover()
  await p.waitForTimeout(1200)
  await shot(p, 'ship-awake')
  await p.close()
}
if (want('room')) {
  const p = await open('?place=observatory')
  await shot(p, 'observatory')
  await p.mouse.move(900, 380)
  await p.waitForTimeout(1500)
  await shot(p, 'observatory-awake')
  await p.close()
}
if (want('fade')) {
  const p = await open('')
  await p.getByRole('button', { name: 'Board' }).click()
  await p.waitForTimeout(330)
  await shot(p, 'crossfade')
  await p.close()
}
if (want('small')) for (const q of ['', '?place=observatory']) {
  const p = await open(q, { width: 430, height: 860 })
  await shot(p, `small-${q ? 'observatory' : 'ship'}`)
  await p.close()
}
for (const [name, path, viewport] of [
  ['characters', 'characters'], ['panel', 'characters/1310'], ['mine', 'mine'],
  ['small-characters', 'characters', { width: 430, height: 860 }], ['small-mine', 'mine', { width: 430, height: 860 }],
]) if (want(name)) {
  const p = await open(path, viewport)
  await shot(p, name)
  await p.close()
}
await browser.close()
process.exit(failed ? 1 : 0)
