import gsap from '/node_modules/gsap/index.js'

/* 112.5 bpm: one beat is 32 frames, one bar 128. Everything that happens, happens on a beat. */
const FPS = 60, BEAT = 32 / 60
const T = (bar, beat = 0) => (bar * 4 + beat) * BEAT
const END = T(22, 1.5)
const $ = (s) => document.querySelector(s)
const cues = [] // sound cues, read by audio.py
const cue = (t, name, v = 0) => cues.push({ t, name, v })
const tl = gsap.timeline({ paused: true })
tl.set({}, {}, END)

/* The app runs three times, so a cut never has to wait for a page. */
const SHOTS = [[0, 'app'], [T(9, 2), 'teams'], [T(12), 'next'], [T(15), 'app']]
const PAGES = { app: '/', teams: '/mine/teams', next: '/upcoming/robin-summeretto' }
const SCALE = { app: 1, teams: 1280 / 1440, next: 1 } // as in film.html
const win = (name) => $(`#${name} iframe`).contentWindow
const shotAt = (t) => SHOTS.findLast(([from]) => from <= t + 1e-6)[1]
const one = (name, s) => win(name).document.querySelector(s)
const press = (name, key) => { const w = win(name); (w.document.activeElement ?? w.document.body).dispatchEvent(new w.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })) }

const BOARD = T(2, 1), DROP = T(4), DOOR = T(5), ADD = T(7), OPEN = T(8), TEAM = T(9, 2), ASK = T(12), VERDICT = T(14), ROOMS = T(15), HATCH = T(15, 1), SPACE = T(17, 2), PLANET = T(17, 3), BACK = T(19, 2), LEAVE = T(19, 2.5), LAST = T(21)
const ADDS = 7

/* ---------- Lettering: letters come out of the warp, drawn out sideways, and snap to their width ---------- */
function say(text, { x = 960, y = 540, size = 116, from, to = END, align = 'center', small = false, scrim = 0 }) {
  const n = document.createElement('div')
  n.className = small ? 'say small' : 'say'
  n.style.cssText = `font-size:${size}px;left:${x}px;top:${y}px;`
  for (const ch of text) { const s = document.createElement('span'); s.textContent = ch; if (ch === ' ' && !small) s.style.width = '.25em'; n.append(s) }
  $('#says').append(n)
  gsap.set(n, { xPercent: align === 'center' ? -50 : 0, yPercent: -50 })
  tl.set(n, { visibility: 'visible' }, from)
  const mid = (n.children.length - 1) / 2
  tl.fromTo(n.children, { opacity: 0, filter: 'blur(16px)', scaleX: small ? 1 : 3.2, x: (i) => (align === 'center' ? i - mid : i + 2) * size * (small ? 0.12 : 0.42) },
    { opacity: 1, filter: 'blur(0px)', scaleX: 1, x: 0, duration: small ? 0.7 : 0.62, ease: 'expo.out', stagger: { amount: 0.12, from: align === 'center' ? 'center' : 'start' } }, from)
  tl.fromTo(n, { scale: 1 }, { scale: 1.035, duration: to - from + 0.4, ease: 'none' }, from)
  if (to < END) {
    tl.to(n.children, { opacity: 0, filter: 'blur(14px)', scaleX: small ? 1 : 2.4, x: (i) => (align === 'center' ? i - mid : i + 2) * size * 0.3, duration: 0.34, ease: 'power3.in' }, to)
    tl.set(n, { visibility: 'hidden' }, to + 0.36)
  }
  if (scrim) {
    tl.to('#scrim', { opacity: scrim, duration: 0.25 }, from - 0.1).to('#scrim', { opacity: 0, duration: 0.45 }, to)
    tl.fromTo(focus, { blur: 14 }, { blur: 14, duration: to - from, immediateRender: false }, from).to(focus, { blur: 0, duration: 0.5, ease: 'power2.out' }, to)
  }
}
const focus = { blur: 0 }

function build() {
  tl.fromTo('#dark', { opacity: 1 }, { opacity: 0, duration: 1.1, ease: 'power1.inOut' }, 0)
  say('Pull planner', { from: T(0, 1), to: T(1, 3), size: 236, y: 500 })
  say('A roster and pull adviser for Honkai: Star Rail', { from: T(0, 2), to: T(1, 2.9), size: 42, y: 668, small: true })
  // the ship steps back a little behind its name
  tl.to('#scrim', { opacity: 0.4, duration: 0.5 }, T(0, 1)).to('#scrim', { opacity: 0, duration: 0.4 }, T(1, 3)).to('#scrim', { opacity: 0.4, duration: 0.5 }, LAST)
  cue(T(0, 1), 'title'); cue(T(1, 3), 'whoosh')

  cue(BOARD, 'board'); cue(DROP, 'drop')
  cue(DOOR, 'click'); cue(DOOR, 'fly')

  say('Tick off who you own', { from: T(6), to: T(6, 2), scrim: 0.62 })
  cue(T(6), 'whoosh'); cue(T(6, 3), 'click')
  for (let i = 0; i < ADDS; i++) cue(ADD + i * BEAT / 2, 'add', i)
  cue(OPEN, 'open')
  ;[T(8, 2), T(8, 3), T(9), T(9, 1)].forEach((t, i) => cue(t, 'flip', i))

  say('Build your dream teams', { from: TEAM, to: T(10) - 0.12, scrim: 0.62 })
  cue(TEAM, 'cut'); cue(T(10), 'click')
  ;[T(10, 2), T(10, 3), T(11), T(11, 1)].forEach((t, i) => { cue(t, 'pick', i); cue(t + BEAT, 'land', i) })
  cue(T(11, 3), 'premium')

  say('Is she worth your jades?', { from: ASK, to: T(12, 2.6), scrim: 0.7 })
  cue(ASK, 'question'); cue(T(13), 'click'); cue(T(13), 'think'); cue(VERDICT, 'verdict')

  cue(ROOMS, 'room'); cue(HATCH, 'click'); cue(HATCH, 'climb'); cue(T(16, 3), 'arrive', 0)
  cue(SPACE, 'room'); cue(PLANET, 'click'); cue(PLANET, 'space'); cue(T(18, 3), 'arrive', 1)
  cue(LEAVE, 'click'); cue(LEAVE, 'leave'); cue(LAST, 'end')
  // a short breath of dark in every cut
  for (const t of [TEAM, ASK, ROOMS, SPACE, BACK]) tl.fromTo('#dark', { opacity: 0.75 }, { opacity: 0, duration: 0.3, ease: 'power2.out', immediateRender: false }, t)

  say('Pull planner', { from: LAST, size: 236, y: 500 })
  say('Board the ship. See who is worth your jades.', { from: T(21, 1), size: 46, y: 672, small: true })
  tl.to('#dark', { opacity: 1, duration: 0.8, ease: 'power1.in' }, END - 0.85)
}

/* ---------- Camera over the page: focus in page pixels, and zoom ---------- */
const cam = { x: 640, y: 360, z: 1 }
const HOME = { x: 640, y: 360, z: 1 }
function camera() {
  const shot = (t, d, to, ease = 'power2.inOut') => tl.to(cam, { ...to, duration: d, ease }, t)
  const cut = (t, to) => tl.set(cam, to, t)
  shot(T(6, 3), 1.0, { x: 640, y: 380, z: 1.05 })
  shot(OPEN - 0.1, 0.7, HOME)
  cut(TEAM, HOME)
  shot(T(11, 2), 0.9, { x: 640, y: 300, z: 1.04 })
  cut(ASK, HOME)
  shot(T(12, 2.8), 1.1, { x: 850, y: 372, z: 1.26 })
  shot(T(13, 2.8), 0.62, { x: 860, y: 300, z: 1.4 }, 'power2.in')
  tl.fromTo(cam, { x: 905, y: 250, z: 2.5 }, { z: 1.72, duration: 0.6, ease: 'expo.out', immediateRender: false }, VERDICT)
  shot(VERDICT + 0.6, 1.4, { x: 880, y: 285, z: 1.6 }, 'none')
  for (const t of [ROOMS, SPACE, BACK]) tl.fromTo(cam, { x: 640, y: 360, z: 1.16 }, { z: 1, duration: 1.05, ease: 'expo.out', immediateRender: false }, t)
}
function view() {
  const s = 1.5 * cam.z, w = 960 / s, h = 540 / s
  return { s, x: gsap.utils.clamp(w, 1280 - w, cam.x), y: gsap.utils.clamp(h, 720 - h, cam.y) }
}
const toPage = ([x, y]) => { const v = view(); return { x: 960 + (x - v.x) * v.s, y: 540 + (y - v.y) * v.s } }

/* ---------- The mouse. Points are [time, x, y] or [time, selector] in page pixels ---------- */
const SWEEP = [0, 1, 3, 4, 9, 7, 5] // the ones I own: along the first row and back on the second
const card = (i) => `.grid > li:nth-child(${i + 1}) button`
const TEAM_OF = ['Castorice', 'Evernight', 'Cyrene', 'Hyacine']
const pick = (name) => `.picker-list button[aria-label^="${name},"]`
const PATH = [
  [0, 420, 520], [2, 760, 420], [T(1, 3), 900, 380], [BOARD - 0.25, '.lead'], [BOARD, '.lead'], [T(3), 760, 400], [DROP, 700, 420],
  [T(4, 1), 640, 560], [T(4, 2), 560, 520], [T(4, 3), 240, 372], [DOOR, 236, 366], [DOOR + 0.8, 520, 380], [T(6), 700, 430], [T(6, 2.4), '.box-button.lead'], [T(6, 3), '.box-button.lead'],
  ...Array.from({ length: ADDS }, (_, i) => [ADD + i * BEAT / 2, card(SWEEP[i])]),
  [OPEN - 0.12, card(1)], [OPEN, card(1)], [OPEN + 0.9, 900, 420], [T(9, 1.9), 760, 380],
  [TEAM, 900, 300], [T(10) - 0.2, '.box-button.lead'], [T(10), '.box-button.lead'],
  [T(10, 2), pick(TEAM_OF[0])], [T(10, 3), pick(TEAM_OF[1])], [T(11), pick(TEAM_OF[2])], [T(11, 1), pick(TEAM_OF[3])],
  [T(11, 2.7), '.team .switch'], [T(11, 3), '.team .switch'], [T(12) - 0.05, 560, 420],
  [ASK, 980, 300], [T(12, 3.5), '.ask .lead'], [T(13), '.ask .lead'], [T(13, 2), 900, 560], [VERDICT, 1010, 480], [ROOMS - 0.05, 1040, 420],
  [ROOMS, 720, 330], [HATCH - 0.15, 644, 176], [HATCH, 642, 172], [HATCH + 2, 820, 590], [SPACE - 0.05, 850, 610],
  [SPACE, 600, 420], [PLANET - 0.15, 546, 372], [PLANET, 544, 370], [PLANET + 1.8, 900, 600], [BACK - 0.05, 930, 615], [BACK, '.outside-view'], [LEAVE, '.outside-view'], [LEAVE + 1.4, 860, 420], [LAST + 1, 700, 360], [END, 560, 420], [END + 1, 520, 420],
]
const CLICKS = [BOARD, DOOR, T(6, 3), ...Array.from({ length: ADDS }, (_, i) => ADD + i * BEAT / 2), OPEN, T(10), T(10, 2), T(10, 3), T(11), T(11, 1), T(11, 3), T(13), HATCH, PLANET, LEAVE]
const last = new Map()
function place(p, shot) {
  if (typeof p[1] !== 'string') return p.slice(1)
  const r = one(shot, p[1])?.getBoundingClientRect()
  // what was clicked may be gone by now: the mouse stays where it was
  if (r) last.set(p, [r.left + r.width / 2, r.top + Math.min(r.height / 2, 90)].map((v) => v * SCALE[shot]))
  else if (!last.has(p)) throw new Error(`${p[0].toFixed(2)}: nothing fits ${p[1]}`)
  return last.get(p)
}
function along(t) {
  const shot = shotAt(t)
  const i = PATH.findLastIndex((p) => p[0] <= t + 1e-6), a = PATH[i], b = PATH[i + 1]
  const same = (p) => p && shotAt(p[0]) === shot
  const A = place(a, shot)
  if (!same(b)) return A
  // what is not there yet when the mouse sets out is looked for a moment later
  const B = typeof b[1] === 'string' && !one(shot, b[1]) ? A : place(b, shot)
  const u = gsap.utils.clamp(0, 1, (t - a[0]) / (b[0] - a[0])), e = u * u * (3 - 2 * u)
  return [0, 1].map((k) => A[k] + (B[k] - A[k]) * e)
}

/* ---------- What the person does besides ---------- */
const todo = []
const at = (t, fn) => todo.push({ t, fn })
const hold = (name, on) => win(name).document.documentElement.classList.toggle('film-hold', on)
const go = (path) => { const w = win('app'); w.document.querySelector(`.nav a[href="${path}"]`).click() }
/** Scrolls like a hand on the wheel. */
function scroll(name, from, seconds, goal) {
  let start = 0, end = 0
  at(from, () => { start = win(name).scrollY; end = goal() })
  const n = Math.round(seconds * FPS)
  for (let i = 1; i <= n; i++) at(from + i / FPS, () => win(name).scrollTo(0, start + (end - start) * gsap.parseEase('power3.inOut')(i / n)))
}
const topOf = (name, s, off) => win(name).scrollY + one(name, s).getBoundingClientRect().top - off
function script() {
  at(0, () => hold('app', true)); at(T(1, 3.2), () => hold('app', false))
  scroll('app', T(5, 3.5), 1.0, () => topOf('app', '.tools', 80))
  at(ADD + (ADDS - 0.6) * BEAT / 2, () => one('app', '.box-button.lead').click()) // quick add off again
  ;[[T(8, 2), 'Left'], [T(8, 3), 'Down'], [T(9), 'Down'], [T(9, 1), 'Left']].forEach(([t, way]) => at(t, () => press('app', `Arrow${way}`)))
  at(T(9, 2), () => own(true))
  at(T(10), () => press('app', 'Escape'))
  at(T(11), () => { go('/'); win('app').scrollTo(0, 0) })
  scroll('teams', TEAM + 0.1, 0.7, () => topOf('teams', 'h1', 100))
  // the last one is further down in the list
  const list = () => one('teams', '.picker-list'), from = T(11, 0.15), n = Math.round(0.6 * BEAT * FPS)
  let way = 0
  at(from, () => { const l = list().getBoundingClientRect(), c = one('teams', pick(TEAM_OF[3])).closest('li').getBoundingClientRect(); way = Math.max(0, c.bottom - l.bottom + 12) })
  for (let i = 1; i <= n; i++) at(from + i / FPS, () => { list().scrollTop = way * gsap.parseEase('power2.inOut')(i / n) })
  scroll('next', T(12, 2), 0.9, () => topOf('next', '.advice', 84))
  scroll('next', T(13, 2.8), 0.62, () => topOf('next', '.ask', 90))
  // the answer waits for its beat
  at(VERDICT - 1 / FPS, async () => { while ((await (await fetch('/api/update')).json()).job.state === 'running') await rest(100); release() })
  at(VERDICT, () => win('next').scrollTo(0, topOf('next', '.ask', 90)))
  // back in the control room without the flight: the camera is there at once
  for (const t of [SPACE, BACK]) { at(t - 3 / FPS, () => go('/')); at(t, () => press('app', 'Escape')) }
  at(LEAVE + 1.2, () => hold('app', true))
  todo.sort((a, b) => a.t - b.t)
}

/* ---------- Frame by frame ---------- */
const rest = (ms = 0) => new Promise((r) => __clock.real.setTimeout(r, ms))
let waiting = 0, held = []
const release = () => { for (const go of held.splice(0)) go() }
/** The server answers between two frames, however long that takes, except where the film makes it wait. */
function network(w) {
  const real = w.fetch.bind(w)
  w.fetch = async (url, init) => {
    const method = init?.method ?? 'GET'
    if (url === '/api/update' && method === 'GET') await new w.Promise((r) => held.push(r))
    waiting++
    try {
      const r = await real(url, init), text = await r.text()
      const body = method === 'POST' && url.startsWith('/api/advice') ? text.replace(/"started":"[^"]+"/, `"started":"${new w.Date(w.Date.now()).toISOString()}"`) : text
      return new w.Response(body, { status: r.status, headers: r.headers })
    } finally { waiting-- }
  }
}
/** Those who are ticked off in the film, and are back afterwards for the teams and the advice. */
let away = []
const own = (owned) => Promise.all(away.map((id) => fetch(`/api/roster/${id}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ owned }) })))
window.__film = {
  frames: Math.round(END * FPS), cues,
  async ready() {
    await Promise.all(['800 100px Hubot', '560 40px Hubot', '800 100px Plain'].map((f) => document.fonts.load(f)))
    const names = Object.keys(PAGES)
    const step = async (list, n, ms) => { for (let i = 0; i < n; i++) { for (const x of list) win(x).__clock?.step(1000 / FPS); await rest(ms) } }
    // the two that are inside already load first, with everybody I own
    for (const n of ['teams', 'next']) $(`#${n} iframe`).src = PAGES[n]
    await step(['teams', 'next'], 80, 60)
    // then the first ones in the grid are not ticked off yet, for as long as the grid is seen
    const state = await (await fetch('/api/state')).json()
    const age = (c) => (c.release === null ? Infinity : c.release.split('.').reduce((n, x) => n * 100 + Number(x), 0))
    const order = [...state.characters].sort((a, b) => (age(b) === age(a) ? 0 : age(b) - age(a)) || a.name.localeCompare(b.name))
    away = order.slice(0, 10).filter((c) => state.roster[c.id]?.owned).map((c) => c.id)
    await own(false)
    // the one that starts outside must not find the note that somebody is on board already
    sessionStorage.removeItem('arrived')
    $('#app iframe').src = PAGES.app
    await step(['app'], 40, 60)
    if (win('app').stage?.useStage.getState().place !== 'ship') throw new Error('The film has to start outside')
    // let every page load and settle on its own clock
    await step(names, 280, 12)
    for (const n of names) {
      const w = win(n)
      if (!w.document.querySelector('canvas')) throw new Error(`No 3D scene in ${n}`)
      const style = w.document.createElement('style')
      style.textContent = '[id^="leva"], .leva-c-kWgxhW { display: none !important } ::-webkit-scrollbar { display: none } .film-hold .nav, .film-hold .layer { opacity: 0 !important; transition: opacity .4s !important }'
      w.document.head.append(style)
      network(w)
      // no picture may turn up late
      await Promise.all(state.characters.flatMap((c) => Object.values(c.art ?? {})).filter((src) => typeof src === 'string').map((src) => { const img = new w.Image(); img.src = src; return img.decode().catch(() => {}) }))
    }
    build(); camera(); script()
  },
  mouse(i) {
    const t = i / FPS
    tl.seek(t + 0.001, false)
    const p = toPage(along(t))
    const out = [{ type: 'mouseMoved', ...p }]
    if (CLICKS.some((c) => Math.round(c * FPS) === i)) out.push({ type: 'mousePressed', ...p }, { type: 'mouseReleased', ...p })
    return out
  },
  async frame(i) {
    const t = i / FPS, shot = shotAt(t)
    while (todo.length && todo[0].t <= t + 1e-6) await todo.shift().fn()
    const v = view()
    for (const n of Object.keys(PAGES)) {
      const s = $(`#${n}`).style
      s.visibility = n === shot ? 'visible' : 'hidden'
      s.transform = `translate(960px,540px) scale(${v.s}) translate(${-v.x}px,${-v.y}px)`
      s.filter = focus.blur > 0.05 ? `blur(${focus.blur}px)` : 'none'
    }
    await rest(2)
    while (waiting) await rest(5)
    __clock.step(1000 / FPS)
    for (const n of Object.keys(PAGES)) if (n === shot || (n === 'app' && t > TEAM)) win(n).__clock.step(1000 / FPS)
    await rest(3)
    const w = win(shot), g = w.stage?.useStage.getState()
    return { t, state: { shot, path: w.location.pathname, place: g?.place, jump: w.stage?.jump.mode, settled: g?.settled, owned: one(shot, '.hint')?.textContent, verdict: one(shot, '.verdict')?.textContent } }
  },
}
