import { buildShip } from '../ship/buildShip'
import { dice, type Pt } from './kit'

/** The colours of a screen: `tint` is the main colour as numbers, for see-through things. */
export type Theme = { bg: string; tint: string; main: string; hi: string; mid: string; low: string; alt: string; ink: string; soft: string; from?: string; to?: string }
export const HOT: Theme = { bg: '#0d0706', tint: '255,106,42', main: '#ff6a2a', hi: '#ffc48a', mid: '#b5481c', low: '#4a2012', alt: '#b9d6ec', ink: '#ffe9d6', soft: '#e08a55' }
export const ICE: Theme = { bg: '#070a0d', tint: '125,165,195', main: '#a9cfea', hi: '#eef4f8', mid: '#55788f', low: '#1f313d', alt: '#ff6a2a', ink: '#e4ebf0', soft: '#a9cfea' }
export const SUN: Theme = { bg: '#e2611f', from: '#f58a3a', to: '#cf4a14', tint: '255,240,222', main: '#fff0dc', hi: '#ffffff', mid: '#ffcfa3', low: '#b9430f', alt: '#4a1604', ink: '#ffffff', soft: '#fff0dc' }

const { PI, sin, cos, floor, max, min, round } = Math
type Area = [number, number, number, number]
type Line = [x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, long: number]

/** My ship as lines: x across, y up, z along. */
let plan: { lines: Line[]; wide: number; z: [number, number]; y: [number, number] } | undefined
function shipPlan() {
  if (plan) return plan
  const g = buildShip().lines, a = g.getAttribute('aStart'), b = g.getAttribute('aEnd'), lines: Line[] = []
  for (let i = 0; i < a.count; i++) {
    const p = [a.getX(i), a.getY(i), a.getZ(i)], q = [b.getX(i), b.getY(i), b.getZ(i)], long = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2])
    if (long > 0.02) lines.push([p[0], p[1], p[2], q[0], q[1], q[2], long])
  }
  const ends = (i: number): [number, number] => { const v = lines.flatMap((l) => [l[i], l[i + 3]]); return [v.reduce((m, x) => min(m, x)), v.reduce((m, x) => max(m, x))] }
  return (plan = { lines, wide: max(...ends(0).map(Math.abs)), z: ends(2), y: ends(1) })
}

const SHELL = ['$ ship status --all', '  hull ............ ok', '  engines ......... ok', '  air ............. ok', '  heat shield ..... ok', '$ nav compute --route', '  reading star map', '  checking 48 windows', '  best window found', '  route saved ..... done', '$ scan planet --deep', '  sending pulse 1 of 3', '  sending pulse 2 of 3', '  sending pulse 3 of 3', '  layers found: 5', '  core is warm', '  model built ..... done', '$ watch signals', '  channel 1 ....... clear', '  channel 2 ....... noisy', '  channel 3 ....... clear', '$ drive --warm-up', '  coils ........... ok', '  field ........... ok', '  ready to jump', '$ telescope --follow', '  target locked', '  tracking ........ ok'].join('\n') + '\n'

/** Draws the parts that the screens in the control room are made of. Everything shown is made up. */
export class Draw {
  x: CanvasRenderingContext2D
  T: Theme
  /** seconds */
  t: number
  r: () => number
  private kept: Map<string, HTMLCanvasElement>
  constructor(x: CanvasRenderingContext2D, T: Theme, seed: number, t: number, kept: Map<string, HTMLCanvasElement>) { this.x = x; this.T = T; this.t = t; this.r = dice(seed * 17 + 5); this.kept = kept }
  /** The same sheet in other colours. */
  in(T: Theme, seed: number) { return new Draw(this.x, T, seed, this.t, this.kept) }
  /** What never changes is drawn once and kept. */
  still(name: string, seed: number, fn: (d: Draw) => void) {
    let c = this.kept.get(name)
    if (!c) {
      c = document.createElement('canvas')
      c.width = this.x.canvas.width
      c.height = this.x.canvas.height
      const x = c.getContext('2d')!
      x.setTransform(this.x.getTransform())
      fn(new Draw(x, this.T, seed, 0, this.kept))
      this.kept.set(name, c)
    }
    this.x.save()
    this.x.resetTransform()
    this.x.drawImage(c, 0, 0)
    this.x.restore()
  }

  text(t: string, a: number, b: number, size = 17, c = this.T.mid, align: CanvasTextAlign = 'left', weight = 500) {
    this.x.font = `${weight} ${size}px Menlo, monospace`
    this.x.fillStyle = c
    this.x.textAlign = align
    this.x.fillText(t, a, b)
    this.x.textAlign = 'left'
  }
  box(a: number, b: number, w: number, h: number, c: string | CanvasGradient) { this.x.fillStyle = c; this.x.fillRect(a, b, w, h) }
  private pen(c: string | CanvasGradient, w: number, dash: number[], fn: () => void) { const x = this.x; x.strokeStyle = c; x.lineWidth = w; x.lineJoin = 'round'; x.setLineDash(dash); x.beginPath(); fn(); x.stroke(); x.setLineDash([]) }
  path(p: Pt[], c: string | CanvasGradient = this.T.main, w = 3, dash: number[] = []) { this.pen(c, w, dash, () => p.forEach(([a, b], i) => (i ? this.x.lineTo(a, b) : this.x.moveTo(a, b)))) }
  /** Part of a circle, from 0 to 1, starting at the top. */
  arc(a: number, b: number, r: number, from = 0, to = 1, c = this.T.main, w = 3, dash: number[] = []) { this.pen(c, w, dash, () => this.x.arc(a, b, max(r, 0.1), from * 2 * PI - PI / 2, to * 2 * PI - PI / 2)) }
  oval(a: number, b: number, rx: number, ry: number, turn: number, c: string, w = 2, dash: number[] = [], from = 0, to = 2 * PI) { this.pen(c, w, dash, () => this.x.ellipse(a, b, rx, ry, turn, from, to)) }
  dot(a: number, b: number, r: number, c = this.T.main) { this.x.fillStyle = c; this.x.beginPath(); this.x.arc(a, b, r, 0, 7); this.x.fill() }
  num(n = 3) { return String(floor(this.r() * 10 ** n)).padStart(n, '0') }
  /** Something to clip to while `fn` draws. */
  inside([a, b, w, h]: Area, fn: () => void) { const x = this.x; x.save(); x.beginPath(); x.rect(a, b, w, h); x.clip(); fn(); x.restore() }

  grid(a: number, b: number, w: number, h: number, s: number) {
    const c = `rgba(${this.T.tint},.09)`
    for (let i = 0; i <= w; i += s) this.path([[a + i, b], [a + i, b + h]], c, 1.5)
    for (let i = 0; i <= h; i += s) this.path([[a, b + i], [a + w, b + i]], c, 1.5)
  }
  /** A small framed field with a name, corner marks and a number; returns the space inside. */
  cell(a: number, b: number, w: number, h: number, name = '', fill = 0.035): Area {
    const T = this.T, c = 11
    this.box(a, b, w, h, `rgba(${T.tint},${fill})`)
    this.path([[a, b], [a + w, b], [a + w, b + h], [a, b + h], [a, b]], T.low, 2)
    for (const [p, q, i, j] of [[a, b, 1, 1], [a + w, b, -1, 1], [a, b + h, 1, -1], [a + w, b + h, -1, -1]]) this.path([[p + i * c, q], [p, q], [p, q + j * c]], T.main, 3)
    if (!name) return [a + 10, b + 10, w - 20, h - 20]
    this.box(a + 9, b + 9, 7, 15, T.alt)
    this.text(name, a + 23, b + 23, 17, T.hi)
    const t = 40 + name.length * 10.5
    if (w - t > 70) { this.path([[a + t, b + 17], [a + w - 52, b + 17]], T.low, 2); this.text(this.num(3), a + w - 10, b + 23, 15, T.mid, 'right') }
    return [a + 10, b + 34, w - 20, h - 44]
  }
  dial([a, b, w, h]: Area, value = this.r()) {
    const T = this.T, v = max(0.02, min(1, value + 0.05 * (sin(this.t * 1.3 + a) - sin(a)))), x = a + w / 2, y = b + h / 2, r = min(w, h) / 2 - 3
    for (let i = 0; i < 48; i++) { const t = (i / 48) * 2 * PI, q = i % 4 ? 0.94 : 0.87; this.path([[x + sin(t) * r * q, y - cos(t) * r * q], [x + sin(t) * r, y - cos(t) * r]], i / 48 < v ? T.main : T.low, 2.5) }
    this.arc(x, y, r * 0.72, 0, 1, T.low, r * 0.15)
    this.arc(x, y, r * 0.72, 0, v, T.main, r * 0.15)
    this.arc(x, y, r * 0.52, 0.1, 0.1 + v * 0.6, T.alt, 3)
    this.arc(x, y, r * 0.43, 0, 1, T.mid, 2, [6, 5])
    if (r > 42) this.text(String(round(v * 100)), x, y + r * 0.13, r * 0.36, T.ink, 'center', 700)
    else this.dot(x, y, r * 0.16, T.hi)
  }
  bars([a, b, w, h]: Area, n = 14) {
    const T = this.T, s = w / n, q = floor(h / 9)
    for (let i = 0; i < n; i++) {
      const v = (0.15 + this.r() * 0.85) * (0.86 + 0.14 * sin(this.t * 2.6 + i * 1.7))
      for (let j = 0; j < q; j++) this.box(a + i * s, b + h - (j + 1) * 9 + 3, s * 0.68, 6, j / q >= v ? T.low : j / q > 0.72 ? T.alt : T.main)
    }
  }
  meters([a, b, w, h]: Area, names?: string[]) {
    const T = this.T, n = names?.length ?? floor(h / 22), s = h / n, l = names ? 78 : 0, q = floor((w - l - 46) / 11)
    for (let i = 0; i < n; i++) {
      const y = b + i * s + s * 0.5, v = 0.25 + this.r() * 0.7 + 0.05 * sin(this.t * 1.4 + i * 2.1)
      if (names) this.text(names[i], a, y + 6, 17, T.hi)
      for (let j = 0; j < q; j++) this.box(a + l + j * 11, y - s * 0.24, 7.5, s * 0.48, j / q >= v ? T.low : i % 4 === 2 ? T.alt : T.main)
      this.text(String(round(v * 100)), a + w, y + 6, 16, T.ink, 'right')
    }
  }
  chart([a, b, w, h]: Area, n = 26) {
    const T = this.T, x = this.x
    for (let i = 0; i <= 4; i++) this.path([[a, b + (h * i) / 4], [a + w, b + (h * i) / 4]], T.low, 1.5)
    for (let i = 0; i <= 8; i++) this.path([[a + (w * i) / 8, b], [a + (w * i) / 8, b + h]], T.low, 1.5)
    let v = 0.4
    const p = Array.from({ length: n }, (_, i): Pt => { v = max(0.06, min(0.94, v + (this.r() - 0.5) * 0.26)); return [a + (w * i) / (n - 1), b + v * h] })
    x.fillStyle = `rgba(${T.tint},.2)`
    x.beginPath()
    x.moveTo(a, b + h)
    p.forEach((q) => x.lineTo(...q))
    x.lineTo(a + w, b + h)
    x.fill()
    this.path(p, T.main, 4)
    const m = p[floor(n * 0.62)]
    this.path([[m[0], b], [m[0], b + h]], T.hi, 2, [6, 5])
    this.dot(...m, 7, T.hi)
  }
  wave([a, b, w, h]: Area) {
    const T = this.T, m = b + h / 2
    this.path([[a, m], [a + w, m]], T.low, 2)
    for (const [f, g, c, t, q] of [[3, 0.3, T.mid, 2.5, 1], [5, 0.46, T.main, 4, 0], [8, 0.2, T.alt, 2.5, 2]] as const) this.path(Array.from({ length: 140 }, (_, i): Pt => { const u = i / 139; return [a + w * u, m + sin(u * 2 * PI * f + q - this.t * (1.2 + f * 0.25)) * h * g * sin(u * PI)] }), c, t)
  }
  rows([a, b, w, h]: Area, s = 24, names?: string[]) {
    const T = this.T, n = floor(h / s)
    for (let i = 0; i < n; i++) {
      const y = b + i * s
      if (i % 2) this.box(a, y, w, s, `rgba(${T.tint},.06)`)
      this.text(names?.[i % names.length] ?? `${'abcdefgh'[floor(this.r() * 8)]}${this.num(2)}`, a + 4, y + s * 0.72, s * 0.68, T.main)
      this.text(this.num(4), a + w - 4, y + s * 0.72, s * 0.68, this.r() > 0.8 ? T.alt : T.ink, 'right')
      if (w > 170) this.box(a + w * 0.42, y + s * 0.36, w * 0.24 * this.r(), s * 0.3, T.mid)
    }
  }
  cells([a, b, w, h]: Area, s = 15) {
    const T = this.T
    for (let i = 0; i + s <= w + 3; i += s) for (let j = 0; j + s <= h + 3; j += s) { const v = this.r(); this.box(a + i, b + j, s - 4, s - 4, v > 0.92 ? T.alt : v > 0.62 ? T.main : v > 0.36 ? T.mid : T.low) }
  }
  radar([a, b, w, h]: Area) {
    const T = this.T, x = a + w / 2, y = b + h / 2, r = min(w, h) / 2 - 4, c = this.x, turn = this.t * 1.05 - 0.45
    for (const q of [0.25, 0.5, 0.75, 1]) this.arc(x, y, r * q, 0, 1, q === 1 ? T.main : T.mid, q === 1 ? 4 : 2, q === 0.75 ? [9, 7] : [])
    for (let i = 0; i < 12; i++) { const t = (i / 12) * 2 * PI; this.path([[x + sin(t) * r * 0.12, y - cos(t) * r * 0.12], [x + sin(t) * r, y - cos(t) * r]], T.low, 1.5) }
    for (let i = 0; i < 26; i++) { c.fillStyle = `rgba(${T.tint},${0.34 * (1 - i / 26)})`; c.beginPath(); c.moveTo(x, y); c.arc(x, y, r, turn - 0.05 - i * 0.045, turn - i * 0.045); c.fill() }
    this.path([[x, y], [x + cos(turn) * r, y + sin(turn) * r]], T.hi, 4)
    for (let i = 0; i < 7; i++) {
      const t = this.r() * 2 * PI, q = r * (0.25 + this.r() * 0.65), u = x + cos(t) * q, v = y + sin(t) * q
      this.box(u - 5, v - 5, 10, 10, i % 3 ? T.hi : T.alt)
      if (i % 3 === 0) this.path([[u - 12, v - 12], [u + 12, v - 12], [u + 12, v + 12], [u - 12, v + 12], [u - 12, v - 12]], T.alt, 2.5)
    }
  }
  globe([a, b, w, h]: Area) {
    const T = this.T, x = a + w / 2, y = b + h / 2, r = min(w, h) / 2 - 20, c = this.x, g = c.createRadialGradient(x - r * 0.4, y - r * 0.4, r * 0.1, x, y, r)
    g.addColorStop(0, `rgba(${T.tint},.5)`)
    g.addColorStop(1, `rgba(${T.tint},.05)`)
    c.fillStyle = g
    c.beginPath()
    c.arc(x, y, r, 0, 7)
    c.fill()
    for (const q of [0.2, 0.5, 0.8]) this.oval(x, y, r * q, r, 0.35, T.mid, 2.5)
    for (const q of [-0.7, -0.38, 0, 0.38, 0.7]) { const s = Math.sqrt(1 - q * q); this.oval(x + sin(0.35) * r * q, y + cos(0.35) * r * q, r * s, r * s * 0.22, 0.35, q ? T.mid : T.main, q ? 2.5 : 4) }
    this.arc(x, y, r, 0, 1, T.main, 5)
    this.arc(x, y, r + 11, 0.05, 0.4, T.alt, 4)
    this.arc(x, y, r + 11, 0.55, 0.92, T.mid, 3, [4, 7])
    for (let i = 0; i < 5; i++) { const t = this.r() * 2 * PI, q = r * this.r() * 0.75; this.dot(x + cos(t) * q, y + sin(t) * q, 5, T.alt); this.arc(x + cos(t) * q, y + sin(t) * q, 12, 0, 1, T.alt, 2.5) }
  }
  scale(a: number, b: number, w: number, n = 40) { for (let i = 0; i <= n; i++) this.path([[a + (w * i) / n, b], [a + (w * i) / n, b + (i % 5 ? 6 : 13)]], i % 5 ? this.T.mid : this.T.main, 2) }

  /** A terminal that keeps typing; older lines move up and out. */
  type([a, b, , h]: Area, size = 25) {
    const T = this.T, f = size * 0.7, typed = floor(this.t * 42) + floor(SHELL.length * 0.62)
    // the text starts again and again; only what could still be on the screen is looked at
    const at = typed % SHELL.length, show = (SHELL + SHELL + SHELL.slice(0, at)).split('\n').slice(-floor(h / size))
    show.forEach((l, i) => {
      const y = b + size * (i + 0.74), m = l.match(/^(.*?)( ok| done| clear)$/)
      if (l[0] === '$') { this.text('$', a, y, f, T.alt, 'left', 700); this.text(l.slice(1), a + f * 0.6, y, f, T.ink, 'left', 700) }
      else this.text(m ? m[1] : l, a, y, f, T.soft)
      if (m) this.text(m[2].trim(), a + f * 0.602 * (m[1].length + 1), y, f, T.alt, 'left', 700)
      if (i === show.length - 1 && this.t % 1 < 0.6) this.box(a + l.length * f * 0.602 + 3, y - f * 0.8, f * 0.55, f, T.hi)
    })
  }
  private strokes(s: number, least: number, at: (x: number, y: number, z: number) => Pt) {
    const x = this.x
    x.save()
    x.globalCompositeOperation = 'lighter'
    // drawn in three strokes, one for each brightness
    for (const [low, high, light, w] of [[40, 1e9, 0.62, 2.2], [12, 40, 0.35, 1.5], [least, 12, 0.18, 1.4]]) {
      x.strokeStyle = `rgba(${this.T.tint},${light})`
      x.lineWidth = w
      for (const [x0, y0, z0, x1, y1, z1, long] of shipPlan().lines) if (long * s > low && long * s <= high) { x.beginPath(); x.moveTo(...at(x0, y0, z0)); x.lineTo(...at(x1, y1, z1)); x.stroke() }
    }
    x.restore()
  }
  /** My ship as a turning figure of light. */
  model([a, b, w, h]: Area, yaw: number, pitch = 0.5) {
    const [lo, hi] = shipPlan().z, m = (lo + hi) / 2, s = min(w / (hi - lo) / 0.98, h / 9.4), A = cos(yaw), B = sin(yaw), C = cos(pitch), D = sin(pitch)
    this.strokes(s, 3, (x, y, z) => { const q = (z - m) * A - x * B; return [a + w / 2 + (x * A + (z - m) * B) * s, b + h / 2 - (y * C - q * D) * s] })
  }
  /** My ship from the side. */
  profile([a, b, w, h]: Area) {
    const { z: [lo, hi], y: [y0, y1] } = shipPlan(), s = min(w / (hi - lo), h / (y1 - y0))
    this.strokes(s, 0, (_, y, z) => [a + w / 2 - (z - (lo + hi) / 2) * s, b + h / 2 + ((y0 + y1) / 2 - y) * s])
  }
}

// ---------------------------------------------------------------- a planet cut open

const hash = (i: number, j: number, k: number) => { let h = (i * 374761393 + j * 668265263 + k * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295 }
function noise(x: number, y: number, z: number) {
  const i = floor(x), j = floor(y), k = floor(z), f = (v: number) => v * v * (3 - 2 * v), u = f(x - i), v = f(y - j), w = f(z - k), m = (a: number, b: number, t: number) => a + (b - a) * t
  return m(m(m(hash(i, j, k), hash(i + 1, j, k), u), m(hash(i, j + 1, k), hash(i + 1, j + 1, k), u), v), m(m(hash(i, j, k + 1), hash(i + 1, j, k + 1), u), m(hash(i, j + 1, k + 1), hash(i + 1, j + 1, k + 1), u), v), w)
}

const MAP = [720, 360]
/** The surface as a flat map, so that turning it only means looking somewhere else. */
function surface() {
  const [W, H] = MAP, out = new Uint8Array(W * H * 3)
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const lat = ((j + 0.5) / H - 0.5) * PI, lon = (i / W) * 2 * PI, y = sin(lat), c = cos(lat), u = sin(lon) * c, v = cos(lon) * c
    const f = noise(u * 2.2 + 5, y * 2.2, v * 2.2) * 0.55 + noise(u * 5, y * 5 + 9, v * 5) * 0.28 + noise(u * 13, y * 13, v * 13 + 3) * 0.17, height = (0.75 + (f - 0.5) * 1.6) * 1.05
    let C = f > 0.6 ? [214, 196, 178] : f > 0.52 ? [176, 128, 98] : f > 0.44 ? [158, 72, 38] : [92, 40, 28]
    const la = lat / (PI / 12), lo = lon / (PI / 9)
    if (Math.abs(la - round(la)) < 0.045 || Math.abs(lo - round(lo)) * c < 0.035) C = C.map((q, k) => q * 0.45 + [255, 190, 130][k] * 0.55 + 20)
    for (let k = 0; k < 3; k++) out[(j * W + i) * 3 + k] = min(255, C[k] * height)
  }
  return out
}

/** Rock outside, layers down to the core inside. `draw` turns the outside; `at` finds where a point inside ends up on the screen. */
export function makeSlice(r: number) {
  const n = Math.ceil(r * 2), canvas = document.createElement('canvas'), [W, H] = MAP, map = surface()
  canvas.width = canvas.height = n
  const g = canvas.getContext('2d')!, image = g.createImageData(n, n), I = image.data
  const yaw = 0.78, tip = 0.56, ca = cos(yaw), sa = sin(yaw), cb = cos(tip), sb = sin(tip)
  const turn = (x: number, y: number, z: number) => { const y1 = y * cb + z * sb, z1 = z * cb - y * sb; return [x * ca + z1 * sa, y1, z1 * ca - x * sa] }
  const D = turn(0, 0, -1), L = turn(-0.55, 0.6, 0.58)
  // for every pixel of the outside: where it is, its row and column in the map, and its light
  const outside: number[] = []
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = (i + 0.5) / r - 1, y = 1 - (j + 0.5) / r, q = x * x + y * y, o = (j * n + i) * 4
    if (q > 1) continue
    const p = turn(x, y, Math.sqrt(1 - q)), edge = 255 * min(1, (1 - Math.sqrt(q)) * r)
    if (!(p[0] > 0 && p[1] > 0 && p[2] > 0)) {
      outside.push(o, max(0, min(H - 1, floor((Math.asin(p[1]) / PI + 0.5) * H))) * W, ((Math.atan2(p[0], p[2]) / (2 * PI) + 1) % 1) * W, 0.07 + max(0, p[0] * L[0] + p[1] * L[1] + p[2] * L[2]))
      I[o + 3] = edge
      continue
    }
    // into the corner that is cut away, as far as the first wall
    let far = 9, k = 0
    for (let a = 0; a < 3; a++) if (D[a] < 0 && -p[a] / D[a] < far) { far = -p[a] / D[a]; k = a }
    const s = p.map((v, a) => v + D[a] * far), R = Math.hypot(...s)
    if (R > 1) continue
    const w = R + (noise(s[0] * 9, s[1] * 9, s[2] * 9) - 0.5) * 0.035, m = (w - 0.5) / 0.36
    const C = w < 0.27 ? [255, 244, 214] : w < 0.5 ? [255, 178, 82] : w < 0.86 ? [205 - 70 * m, 74 - 38 * m, 28] : w < 0.955 ? [96, 44, 32] : [196, 182, 168]
    const light = (w < 0.5 ? 1 : 0.62 + max(0, L[k]) * 0.35) * ([0.27, 0.5, 0.86, 0.955].some((v) => Math.abs(w - v) < 0.008) ? 0.45 : 1)
    for (let a = 0; a < 3; a++) I[o + a] = C[a] * light
    I[o + 3] = 255
  }
  const list = Float32Array.from(outside)
  return {
    draw(d: Draw, cx: number, cy: number, spin: number) {
      const shift = ((spin / (2 * PI)) % 1) * W
      for (let i = 0; i < list.length; i += 4) { const o = list[i], q = (list[i + 1] + (floor(list[i + 2] + shift) % W)) * 3, l = list[i + 3]; I[o] = map[q] * l; I[o + 1] = map[q + 1] * l; I[o + 2] = map[q + 2] * l }
      g.putImageData(image, 0, 0)
      d.x.drawImage(canvas, cx - r, cy - r)
    },
    at: (x: number, y: number, z: number): Pt => [(x * ca - z * sa) * r, -(y * cb - (x * sa + z * ca) * sb) * r],
  }
}
