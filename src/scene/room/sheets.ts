import { type Draw, HOT, ICE, makeSlice, SUN, type Theme } from './draw'
import { lerp, type Pt } from './kit'

const PI = Math.PI
const PARTS = ['fuel', 'heat', 'power', 'air', 'water']

function stats(d: Draw, W: number, H: number) {
  const T = d.T, [a, b, w, h] = d.cell(12, 50, W * 0.5, H - 62, 'power'), v = 0.73 + 0.03 * Math.sin(d.t * 1.2), x = a + w / 2, y = b + h * 0.47, r = Math.min(w, h * 0.94) / 2 - 4
  for (let i = 0; i < 40; i++) d.arc(x, y, r * 0.88, i / 40, i / 40 + 0.017, i / 40 < v ? T.main : T.low, r * 0.2)
  d.arc(x, y, r * 0.66, 0, 1, T.mid, 3, [8, 7])
  d.text(Math.round(v * 100) + '%', x, y + r * 0.17, r * 0.46, '#fff', 'center', 800)
  const p = W * 0.5 + 24, q = W * 0.5 - 36
  d.meters(d.cell(p, 50, q, H * 0.42, 'now'), PARTS)
  d.bars(d.cell(p, 62 + H * 0.42, q, H * 0.58 - 74, 'today'), 11)
}

function shell(d: Draw, W: number, H: number) {
  const w = W * 0.66, a = w + 24, v = W - w - 36
  d.still('side', 3, (s) => {
    s.cells(s.cell(a, 232, v, 130, 'ports'))
    s.rows(s.cell(a, 506, v, H - 518, 'jobs'), 24, ['nav', 'scan', 'air', 'log'])
  })
  d.type(d.cell(12, 50, w, H - 62, 'main', 0.02), 36)
  d.meters(d.cell(a, 50, v, 170, 'load'))
  d.wave(d.cell(a, 374, v, 120, 'pulse'))
}

function figure(d: Draw, W: number, H: number) {
  const R = W - 208
  d.still('floor', 4, (s) => {
    const T = s.T, [a, b, w, h] = s.cell(12, 50, W - 232, H - 62, 'model', 0.03), cx = a + w / 2, cy = b + h * 0.72
    s.grid(a, b, w, h, 32)
    for (const [q, c, dash] of [[0.47, T.mid, []], [0.4, T.main, [14, 10]], [0.24, T.mid, [4, 8]]] as [number, string, number[]][]) s.oval(cx, cy, w * q, h * q * 0.48, 0, c, 2.5, dash)
    s.scale(a, b + h - 12, w, 50)
    s.rows(s.cell(R, 444, 196, H - 456, 'checks'), 24, ['hull', 'lens', 'hatch', 'lamps'])
  })
  d.model([22, 84 - (H - 106) * 0.02, W - 252, H - 106], 0.75 + d.t * 0.35)
  d.dial(d.cell(R, 50, 196, 180, 'drive'), 0.78)
  d.meters(d.cell(R, 242, 196, 190, 'parts'), PARTS)
}

function lying(d: Draw, W: number, H: number) {
  const h = H - 62, a = h * 1.05 + 24, b = a + W * 0.25 + 12, v = W - b - 12
  d.still('found', 11, (s) => s.rows(s.cell(a, 50, W * 0.25, h, 'found'), 28))
  d.radar(d.cell(12, 50, h * 1.05, h))
  d.dial(d.cell(b, 50, v * 0.5 - 6, h * 0.52, 'left'), 0.7)
  d.dial(d.cell(b + v * 0.5 + 6, 50, v * 0.5 - 6, h * 0.52, 'right'), 0.5)
  d.bars(d.cell(b, 62 + h * 0.52, v, h * 0.48 - 12, 'echo'), 14)
}

/** The half-round dashboard. */
function arc(d: Draw, W: number, H: number) {
  const T = d.T, x = W / 2, y = H * 0.98
  const ring = (r: number, a: number, b: number, c: string, w: number, dash: number[] = []) => d.oval(x, y, W * 0.5 * r, H * 0.97 * r, 0, c, w, dash, PI + a * PI, PI + b * PI)
  const at = (r: number, t: number): Pt => [x - Math.cos(t * PI) * W * 0.5 * r, y - Math.sin(t * PI) * H * 0.97 * r]
  for (let i = 0; i <= 90; i++) d.path([at(0.93, i / 90), at(i % 10 ? 0.89 : 0.85, i / 90)], i % 10 ? T.mid : '#fff', i % 10 ? 2 : 4)
  ring(0.77, 0, 1, T.low, 26)
  ring(0.77, 0, 0.64 + 0.03 * Math.sin(d.t * 1.1), '#fff', 26)
  ring(0.67, 0.02, 0.98, T.mid, 3, [10, 8])
  for (let i = 0; i < 44; i++) d.path([at(0.47, (i + 0.5) / 44), at(0.5 + 0.13 * Math.abs(Math.sin(i * 1.3 + d.t * 1.6)), (i + 0.5) / 44)], i % 6 === 2 ? T.alt : T.main, 7)
  ring(0.43, 0, 1, '#fff', 4)
  ring(0.38, 0.1, 0.9, T.alt, 5, [20, 12])
  for (const t of [0.1, 0.3, 0.7, 0.9]) { const [u, v] = at(0.8, t); d.text(d.num(2), u, v + 8, 20, T.alt, 'center', 700) }
}

let slice: ReturnType<typeof makeSlice> | undefined
function planet(d: Draw, W: number, H: number) {
  const T = d.T, x = d.x, side = 262, low = 168, R = W - side - 12, by = H - low - 12, bw = W - side - 36
  const [a, b, w, h] = [22, 84, W - side - 56, H - 118 - low], cx = a + w * 0.5, cy = b + h * 0.5, r = h * 0.37
  d.still('frame', 9, (s) => {
    s.cell(12, 50, W - side - 36, H - 74 - low, 'model', 0.03)
    s.grid(a, b, w, h, 34)
    s.arc(cx, cy, r * 1.13, 0, 1, T.mid, 2.5, [4, 8])
    s.arc(cx, cy, r * 1.24, 0, 1, T.low, 9)
    s.oval(cx, cy, r * 1.62, r * 0.42, -0.24, T.mid, 2, [14, 9])
    const e = s.in(ICE, 31)
    e.globe(e.cell(R, 50, side, 240, 'map'))
    // what it is made of
    const [p, q, f, z] = s.cell(R, 302, side, 170, 'layers'), colors = ['#c4b6a8', '#7a3524', '#b9431c', '#ffb252', '#fff4d6']
    let u = 0
    ;[0.09, 0.2, 0.36, 0.22, 0.13].forEach((v, i) => {
      s.box(p, q + u * z, f * 0.4, v * z - 3, colors[i])
      const y = q + (u + v / 2) * z
      s.path([[p + f * 0.4 + 6, y], [p + f * 0.55, y]], T.mid, 2)
      s.text(s.num(4), p + f, y + 6, 17, T.ink, 'right')
      u += v
    })
  })
  for (let i = 0; i < 3; i++) { const t = (d.t * 0.02 + i / 3) % 1; d.arc(cx, cy, r * 1.24, t, t + 0.12, i ? T.main : ICE.main, 9) }
  slice ??= makeSlice(r)
  slice.draw(d, cx, cy, d.t * 0.22)
  d.oval(cx, cy, r * 1.62, r * 0.42, -0.24, T.main, 3, [], 0.05, PI)
  const m = PI * 0.3 + d.t * 0.12, mx = Math.cos(m) * r * 1.62, my = Math.sin(m) * r * 0.42
  d.dot(cx + mx * 0.971 + my * 0.238, cy + my * 0.971 - mx * 0.238, 13, T.hi)
  // a line that passes slowly down the planet
  const s = ((d.t * 0.16 + 0.72) % 1) * 2 - 1, k = Math.sqrt(1 - s * s) * r, y = cy + s * r, g = x.createLinearGradient(0, y - 46, 0, y)
  g.addColorStop(0, 'rgba(169,207,234,0)')
  g.addColorStop(1, 'rgba(169,207,234,.28)')
  d.box(cx - k, y - 46, k * 2, 46, g)
  d.path([[cx - k - 26, y], [cx + k + 26, y]], ICE.main, 4)
  for (const [p, way, high, name] of [[[0.02, 0.1, 0.1], -1, 0.3, 'core'], [[0.38, 0.0, 0.12], 1, 0.3, 'melt'], [[0.62, 0.0, 0.3], 1, 0.9, 'mantle'], [[0.55, 0.735, 0.0], 1, 0.08, 'crust'], [[-0.1, -0.5, 0.85], -1, 0.9, 'surface']] as [[number, number, number], number, number, string][]) {
    const at = slice.at(...p), u = cx + at[0], v = cy + at[1], X = way > 0 ? a + w - 96 : a + 96, Y = b + h * high, c = name === 'core' ? '#7a2208' : '#fff'
    d.dot(u, v, 5, c)
    d.arc(u, v, 11, 0, 1, c, 3)
    d.path([[u, v], [X - way * 24, Y], [X + way * 90, Y]], '#fff', 2.5)
    d.text(name, way > 0 ? X - 14 : X + 14, Y - 9, 21, T.ink, way > 0 ? 'left' : 'right', 700)
  }
  // below: what the scan says
  d.dial(d.cell(12, by, 150, low, 'air'), 0.81)
  d.meters(d.cell(174, by, bw * 0.42, low, 'mix'), ['wind', 'cloud', 'heat', 'dust'])
  d.wave(d.cell(186 + bw * 0.42, by, bw * 0.58 - 174, low, 'pulse'))
  d.bars(d.cell(R, 484, side, H - 496, 'light'), 15)
}

/** Places on the flight map, and the way between the two planets. */
function flight(W: number, H: number) {
  const [a, b, w, h] = [22, 84, W - 318, H - 236], cx = a + w / 2
  // the floor of the map: a net that sinks under everything heavy. u runs across, v away from us.
  const wells = [[-0.62, 0.2, 0.2, 165], [1.12, 0.85, 0.2, 190], [0.18, 1.5, 0.13, 110], [-2.0, 1.35, 0.15, 120]]
  const flat = (u: number, v: number, up = 0): Pt => { const s = 1 / (1 + v * 1.45); return [cx + u * w * 0.64 * s, b + h * 0.17 + (h * 0.72 - up) * s] }
  const sink = (u: number, v: number) => wells.reduce((n, [p, q, r, m]) => n - m / (1 + ((u - p) ** 2 + ((v - q) * 0.75) ** 2) / (r * r)), 0)
  const net = (u: number, v: number) => flat(u, v, sink(u, v))
  const [home, goal, moon, far] = [160, 268, 235, 205].map((up, i) => { const [u, v] = wells[i]; return { at: flat(u, v, up), foot: net(u, v) } })
  const from: Pt = [home.at[0] + 116, home.at[1] + 30], to: Pt = [goal.at[0] - 74, goal.at[1] + 38]
  const way = (p: Pt, q: Pt, n = 100) => Array.from({ length: n }, (_, i): Pt => { const t = i / (n - 1), u = 1 - t, f = (k: 0 | 1) => u ** 3 * from[k] + 3 * u * u * t * p[k] + 3 * u * t * t * q[k] + t ** 3 * to[k]; return [f(0), f(1)] })
  const aside = (o: Pt, x: number, y: number): Pt => [o[0] + x, o[1] + y]
  return { area: [a, b, w, h] as const, flat, sink, net, home, goal, moon, far, main: way(aside(home.at, 265, 175), aside(goal.at, -200, 215)), others: [way(aside(home.at, 230, -210), aside(goal.at, -260, -170)), way(aside(home.at, 300, 330), aside(goal.at, -60, 380))] }
}

/** Everything on the flight map that stays: the net, stars, rocks and planets, and the fields around it. */
function map(d: Draw, W: number, H: number, f: ReturnType<typeof flight>) {
  const T = d.T, x = d.x, side = 262, R = W - side - 12, base = 118, [a, b, w, h] = f.area, { home, goal, moon, far } = f
  d.cell(12, 50, W - side - 36, H - 74 - base, 'route', 0.02)
  d.inside([a - 8, b - 4, w + 16, h + 12], () => {
    const thread = (at: (t: number) => Pt, n: number) => {
      for (let i = 0; i < n; i++) {
        const p = at(i / n), g = Math.min(1, -f.sink(...p) / 120), fade = Math.max(0.12, 1 - p[1] / 3.1)
        d.path([f.net(...p), f.net(...at((i + 1) / n))], g > 0.45 ? `rgba(255,${Math.round(150 - g * 50)},${Math.round(90 - g * 40)},${(0.25 + g * 0.6) * fade})` : `rgba(140,185,215,${(0.26 + g * 0.5) * fade})`, 1.6 + g * 1.4)
      }
    }
    for (let i = 0; i <= 26; i++) thread((t) => [-2.6 + t * 5.2, (i / 26) ** 1.35 * 2.8 - 0.12], 110)
    for (let i = 0; i <= 44; i++) thread((t) => [-2.6 + (i / 44) * 5.2, t * 2.92 - 0.12], 60)
    // stars, with a few joined into figures
    for (let i = 0; i < 110; i++) d.dot(a + d.r() * w, b + d.r() * h * 0.42, 0.8 + d.r() * 2, i % 9 ? T.mid : T.hi)
    for (const p of [[[0.36, 0.1], [0.42, 0.05], [0.49, 0.12], [0.56, 0.08], [0.53, 0.2], [0.49, 0.12]], [[0.63, 0.24], [0.68, 0.13], [0.74, 0.06], [0.68, 0.13], [0.6, 0.09]]]) {
      const q = p.map(([u, v]): Pt => [a + u * w, b + v * h])
      d.path(q, T.mid, 1.8, [5, 5])
      q.forEach((s) => d.dot(...s, 4, T.hi))
    }
    // a belt of rocks across the way
    for (let i = 0; i < 150; i++) {
      const t = d.r(), v = 1.18 - t + (d.r() - 0.5) * 0.22, p = f.flat(-0.75 + t * 2.5, v, 26 + d.r() * 30)
      x.save()
      x.translate(...p)
      x.rotate(d.r() * 3)
      const k = (2 + d.r() * 7) / (1 + v * 1.45)
      d.box(-k, -k * 0.7, 2 * k, 1.4 * k, i % 7 ? '#8a7a70' : HOT.hi)
      x.restore()
    }
    // planets, each standing over its own well
    const ball = ([p, q]: Pt, r: number, dark: string, light: string, bands: number) => {
      const g = x.createRadialGradient(-r * 0.45, -r * 0.5, r * 0.2, -r * 0.2, -r * 0.2, r * 1.35)
      g.addColorStop(0, 'rgba(255,255,255,.12)')
      g.addColorStop(0.45, 'rgba(0,0,0,.1)')
      g.addColorStop(1, 'rgba(0,0,0,.88)')
      x.save()
      x.beginPath()
      x.arc(p, q, r, 0, 7)
      x.clip()
      x.translate(p, q)
      x.rotate(-0.3)
      d.box(-r, -r, 2 * r, 2 * r, dark)
      for (let i = 0; i < bands; i++) d.box(-r, -r + ((i + 0.25) * 2 * r) / bands, 2 * r, (r / bands) * (0.7 + (i % 3) * 0.35), light)
      x.rotate(0.3)
      d.box(-r, -r, 2 * r, 2 * r, g)
      x.restore()
      d.arc(p, q, r, 0, 1, light, 2.5)
    }
    for (const [{ at, foot }, r] of [[home, 78], [goal, 58], [moon, 17], [far, 26]] as const) { d.path([[at[0], at[1] + r], foot], T.mid, 2, [5, 6]); d.oval(...foot, r * 0.5, r * 0.15, 0, T.hi, 2) }
    ball(far.at, 26, '#2a3a45', '#66808f', 4)
    ball(moon.at, 17, '#4a3a30', '#b49a84', 3)
    d.oval(...moon.at, 34, 11, 0.2, T.mid, 2)
    d.oval(...goal.at, 128, 34, -0.3, '#ffb25a', 5)
    d.oval(...goal.at, 112, 27, -0.3, HOT.mid, 3)
    ball(goal.at, 58, '#7d2d12', '#ff7a3a', 6)
    d.oval(...goal.at, 128, 34, -0.3, '#ffb25a', 5, [], 0, PI)
    ball(home.at, 78, '#1f3a49', '#7fa9c4', 7)
    d.oval(...home.at, 122, 40, 0.16, T.main, 3)
    d.oval(...home.at, 150, 52, 0.16, T.mid, 2, [10, 8])
    ball([home.at[0] - 118, home.at[1] + 34], 11, '#55616a', '#c9d3da', 3)
    d.arc(...goal.at, 92, 0, 1, T.mid, 2, [8, 8])
    for (let i = 0; i < 4; i++) d.arc(...goal.at, 142, i / 4 + 0.09, i / 4 + 0.16, T.alt, 4)
    for (const p of f.others) d.path(p, T.mid, 2.5, [4, 9])
    // names, and a closer look at the ship
    const tag = (p: number, y: number, t: string, u: string) => { d.text(t, p, y - 4, 20, T.ink, 'left', 700); d.text(u, p, y + 17, 15, T.main) }
    tag(home.at[0] - 60, home.at[1] - 108, 'home', 'orbit 1')
    tag(goal.at[0] - 40, goal.at[1] - 112, 'goal', 'orbit 4')
    tag(moon.at[0] + 42, moon.at[1], 'moon', d.num(3))
    d.box(a + 4, b + 4, 226, 108, T.bg)
    const z = d.cell(a + 4, b + 4, 226, 108, 'ship', 0.06)
    d.profile([z[0] + 6, z[1], z[2] - 12, z[3]])
  })
  d.scale(a, b + h - 6, w, 70)
  // right: where it is going
  const e = d.in(HOT, 23)
  e.globe(e.cell(R, 50, side, 262, 'goal'))
  e.rows(e.cell(R, 324, side, 150, 'air'), 24, ['heat', 'wind', 'light', 'pull'])
  d.chart(d.cell(R, 486, side, H - 498 - base - 12, 'height'), 18)
}

const TRIP = [['leave', 0.1, '00:10'], ['climb', 0.14, '01:40'], ['coast', 0.34, '06:20'], ['turn', 0.1, '07:05'], ['slow', 0.2, '09:30'], ['arrive', 0.12, '10:00']] as const
let paths: ReturnType<typeof flight> | undefined
function route(d: Draw, W: number, H: number) {
  const T = d.T, x = d.x, f = (paths ??= flight(W, H)), P = f.main, base = 118, [a, b, w, h] = f.area
  d.still('map', 3, (s) => map(s, W, H, f))
  // how far it has come; after a while the trip starts again
  const trip = (d.t % 90) / 90, along = lerp(36, 90, trip), N = Math.floor(along)
  d.inside([a - 8, b - 4, w + 16, h + 12], () => {
    for (let i = 6; i < 100; i += 6) {
      const [p, q] = P[i], y = q + 50 + 70 * Math.sin((i / 100) * PI), g = x.createLinearGradient(0, q, 0, y)
      g.addColorStop(0, i < N ? 'rgba(255,106,42,.75)' : 'rgba(170,205,230,.6)')
      g.addColorStop(1, 'rgba(120,160,190,0)')
      d.path([[p, q], [p, y]], g, 2)
    }
    const s: Pt = [lerp(P[N][0], P[N + 1][0], along - N), lerp(P[N][1], P[N + 1][1], along - N)]
    d.path(P.slice(N), HOT.hi, 5, [15, 10])
    d.path([...P.slice(0, N + 1), s], `rgba(${HOT.tint},.25)`, 20)
    d.path([...P.slice(0, N + 1), s], T.alt, 9)
    for (const [i, name, k] of [[14, 'leave', 3], [56, 'coast', 1], [74, 'turn', 1], [92, 'slow', 1]] as const) {
      const p = P[i], y = p[1] + 34 * k
      d.dot(...p, 10, T.bg)
      d.arc(...p, 10, 0, 1, i < N ? T.alt : HOT.hi, 4)
      d.path([[p[0] + 7, p[1] + 9], [p[0] + 24, y], [p[0] + 104, y]], T.main, 2)
      d.text(name, p[0] + 30, y - 6, 18, T.hi, 'left', 700)
      d.text(d.num(3), p[0] + 30, y + 18, 15, T.main)
    }
    d.path([[a + 230, b + 80], [s[0] - 30, b + 80], [s[0] - 6, s[1] - 38]], T.hi, 2)
    d.dot(...s, 25, 'rgba(7,10,13,.75)')
    x.save()
    x.translate(...s)
    x.rotate(Math.atan2(P[N + 2][1] - P[N][1], P[N + 2][0] - P[N][0]))
    x.fillStyle = '#fff'
    x.beginPath()
    x.moveTo(27, 0)
    x.lineTo(-16, 15)
    x.lineTo(-7, 0)
    x.lineTo(-16, -15)
    x.fill()
    x.restore()
    d.arc(...s, 38, 0, 1, T.hi, 3, [12, 8])
  })
  // below: the stages of the trip
  const [p, v, l] = d.cell(12, H - base - 12, W - 24, base, 'trip'), done = lerp(0.36, 0.86, trip)
  let at = 0
  TRIP.forEach(([name, part, time]) => {
    const u = p + at * l, k = part * l - 8, on = Math.max(0, Math.min(1, (done - at) / part))
    d.box(u, v + 26, k, 24, T.low)
    for (let j = 0; j < Math.floor(k / 9); j++) if (j * 9 < k * on) d.box(u + j * 9, v + 26, 6, 24, T.alt); else if (j % 2) d.box(u + j * 9, v + 34, 4, 8, T.mid)
    d.text(name, u, v + 17, 18, on ? T.hi : T.main, 'left', 700)
    d.text(time, u + k, v + 17, 15, T.mid, 'right')
    if (on > 0 && on < 1) { d.path([[u + k * on, v + 22], [u + k * on, v + 60]], '#fff', 4); d.dot(u + k * on, v + 22, 6, '#fff') }
    at += part
  })
  d.scale(p, v + 58, l - 8, 120)
}

/** What each screen shows: its name in the title bar, its colours, and how to draw it on a sheet of W by H. `rest` is how long it waits between two pictures, in seconds. */
export const SHEETS: Record<string, { name?: string; theme: Theme; rest: number; draw: (d: Draw, W: number, H: number) => void }> = {
  stats: { name: 'stats', theme: SUN, rest: 0.08, draw: stats },
  shell: { name: 'terminal', theme: HOT, rest: 0.06, draw: shell },
  figure: { name: 'this ship', theme: HOT, rest: 0.05, draw: figure },
  planet: { name: 'planet scan', theme: HOT, rest: 0.05, draw: planet },
  route: { name: 'flight path', theme: ICE, rest: 0.12, draw: route },
  lying: { name: 'near', theme: SUN, rest: 0.06, draw: lying },
  arc: { theme: SUN, rest: 0.08, draw: arc },
}
