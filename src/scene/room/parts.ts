import * as THREE from 'three'
import { cut, dice, grow, range, rect, V, type Kit, type Pt, type Skin } from './kit'

const TURN = Math.PI * 2
/** What small round things are built around y; this turns them towards the room. */
const OUT: [number, number, number] = [Math.PI / 2, 0, 0]
const round = (r: number, n: number): Pt[] => range(0, 1, n).slice(0, n).map((t) => [Math.cos(t * TURN) * r, Math.sin(t * TURN) * r])

// Everything here lies on a wall or a desk: x to the right, y up, z towards the room, its middle at the origin.

/** A thin box standing on the wall. */
const slab = (k: Kit, m: Skin, x: number, y: number, z: number, w: number, h: number, d: number) => k.box(m, x, y, z + d / 2, w, h, d, { bevel: Math.min(0.02, d * 0.4, h * 0.3, w * 0.3) })

export const on = {
  vent(k: Kit, w: number, h: number, n = 6) {
    k.plate('frame', cut(w, h, 0.07, 'two', -h / 2), 0.05, 0.02, 'edge')
    k.at([0, 0, 0.051], () => {
      k.wall('dark', cut(w - 0.12, h - 0.12, 0.05, 'two', -h / 2 + 0.06))
      for (let i = 0; i < n; i++) slab(k, 'panel', 0, -h / 2 + 0.06 + ((i + 0.5) * (h - 0.12)) / n, 0, w - 0.16, ((h - 0.12) / n) * 0.42, 0.03)
    })
  },
  hatch(k: Kit, w: number, h: number) {
    const o = cut(w, h, Math.min(w, h) * 0.22, 'two', -h / 2)
    k.plate('panel', o, 0.05, 0.02, 'edge')
    k.line(grow(o, -0.06).map(([x, y]) => V(x, y, 0.054)), 'detail', true, 'panel')
    for (const s of [-1, 1]) slab(k, 'white', s * (w / 2 - 0.11), s * (h / 2 - 0.11), 0.05, 0.045, 0.045, 0.02)
    slab(k, 'frame', 0, -h * 0.18, 0.05, Math.min(0.26, w * 0.4), 0.04, 0.05)
    k.quad('ember', ...rect(-w * 0.28, h * 0.12, w * 0.3, 0.05, 0.056))
    for (let i = 0; i < 4; i++) k.line([V(w * 0.1 + i * 0.045, h * 0.1, 0.055), V(w * 0.1 + i * 0.045, h * 0.24, 0.055)], 'hair', false, 'panel')
  },
  port(k: Kit, r: number) {
    k.at([0, 0, 0], () => {
      k.s.frame.lathe([[r, 0], [r, 0.05], [r * 0.86, 0.09], [r * 0.66, 0.09], [r * 0.6, 0.04], [0, 0.04]], { sides: 12, weight: 'edge', crease: 20 })
      k.s.frame.ring(r * 0.36, 0.045, 'detail', 0, TURN, 20)
      k.glow('ember', new THREE.CircleGeometry(r * 0.14, 10).rotateX(-Math.PI / 2).translate(0, 0.046, 0))
      for (let i = 0; i < 6; i++) { const x = Math.sin((i / 6) * TURN) * r, z = Math.cos((i / 6) * TURN) * r; k.line([V(x * 0.36, 0.045, z * 0.36), V(x * 0.58, 0.045, z * 0.58)], 'hair', false, 'frame') }
    }, OUT)
  },
  slits(k: Kit, w: number, n: number, y = 0) {
    const s = w / n
    for (let j = 0; j < n; j++) k.quad(j % 5 === 1 ? 'ember' : 'slit', ...rect(-w / 2 + j * s, y, s * 0.6, 0.05, 0.005))
  },
}

const bit = (k: Kit, m: Skin, x: number, y: number, w: number, h: number, d: number) => k.box(m, x, y, d / 2, w, h, d, { bevel: Math.min(0.006, d * 0.4), weight: 'hair' })
/** The plate that small controls stand on. */
const base = (k: Kit, w: number, h: number) => k.plate('panel', cut(w, h, 0.05, 'two', -h / 2), 0.025, 0.01, 'edge')
/** A small dark screen in a rim; `draw` works on its glass. */
function glass(k: Kit, w: number, h: number, draw: () => void) {
  const o = cut(w, h, 0.05, 'two', -h / 2)
  k.plate('frame', o, 0.04, 0.015, 'edge')
  k.at([0, 0, 0.041], () => { k.pane('glass', grow(o, -0.025)); draw() })
}

/** Things to press, turn and read. */
export const tools = {
  keys(k: Kit, w: number, h: number, cols: number, rows: number, seed: number) {
    const r = dice(seed + 7), a = (w - 0.06) / cols, b = (h - 0.06) / rows
    base(k, w, h)
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const x = -w / 2 + 0.03 + a * (i + 0.5), y = -h / 2 + 0.03 + b * (j + 0.5), v = r()
      if (v >= 0.26) { bit(k, v < 0.72 ? 'frame' : v < 0.93 ? 'white' : 'orange', x, y, a * 0.74, b * 0.7, 0.042); continue }
      bit(k, 'dark', x, y, a * 0.74, b * 0.7, 0.036)
      k.quad(v < 0.11 ? 'ember' : v < 0.17 ? 'amber' : v < 0.22 ? 'ice' : 'ink', ...rect(x - a * 0.28, y - b * 0.24, a * 0.56, b * 0.48, 0.0375))
    }
  },
  radar(k: Kit, r: number) {
    k.plate('frame', round(r, 12), 0.04, 0.015, 'edge')
    k.glow('glass', new THREE.CircleGeometry(r * 0.86, 24).translate(0, 0, 0.0405))
    for (const q of [0.28, 0.52, 0.78]) k.trace(q > 0.7 ? 'ice' : 'slit', round(r * q, 28), 0.005, 0.043, true)
    k.trace('slit', [[-r * 0.78, 0], [r * 0.78, 0]], 0.004, 0.043)
    k.trace('slit', [[0, -r * 0.78], [0, r * 0.78]], 0.004, 0.043)
    k.glow('dim', new THREE.CircleGeometry(r * 0.76, 8, 0.5, 0.75).translate(0, 0, 0.042))
    for (const [x, y] of [[0.3, 0.35], [-0.42, 0.18], [0.1, -0.5]]) k.quad('ember', ...rect(x * r - 0.008, y * r - 0.008, 0.02, 0.02, 0.045))
  },
  plot(k: Kit, w: number, h: number, seed: number) {
    const r = dice(seed + 3)
    glass(k, w, h, () => {
      for (let i = 1; i < 6; i++) k.trace('slit', [[-w / 2 + (w * i) / 6, -h / 2 + 0.04], [-w / 2 + (w * i) / 6, h / 2 - 0.04]], 0.002, 0.002)
      for (let i = 1; i < 4; i++) k.trace('slit', [[-w / 2 + 0.04, -h / 2 + (h * i) / 4], [w / 2 - 0.04, -h / 2 + (h * i) / 4]], 0.002, 0.002)
      for (const [name, low, thick] of [['ice', 0.62, 0.005], ['ember', 0.25, 0.008]] as const) k.trace(name, range(0, 1, 9).map((t) => [(t - 0.5) * (w - 0.1), (r() - low) * h * 0.5]), thick)
    })
  },
  bars(k: Kit, w: number, h: number, seed: number) {
    const r = dice(seed + 5), a = (w - 0.1) / 9
    glass(k, w, h, () => { for (let i = 0; i < 9; i++) k.quad(i === 3 || i === 6 ? 'ember' : 'ice', ...rect(-w / 2 + 0.05 + i * a, -h / 2 + 0.05, a * 0.55, (0.25 + r() * 0.65) * (h - 0.1), 0.004)) })
  },
  text(k: Kit, w: number, h: number, seed: number) {
    const r = dice(seed + 9), n = Math.floor((h - 0.09) / 0.036)
    glass(k, w, h, () => { for (let i = 0; i < n; i++) k.quad(i === 1 ? 'ember' : r() > 0.3 ? 'slit' : 'ice', ...rect(-w / 2 + 0.05, h / 2 - 0.07 - i * 0.036, (w - 0.1) * (0.35 + r() * 0.6), 0.012, 0.004)) })
  },
  knobs(k: Kit, n: number, gap: number, r = 0.032) {
    base(k, n * gap + 0.03, r * 3.2)
    for (let i = 0; i < n; i++) k.at([(i - (n - 1) / 2) * gap, 0, 0.025], () => {
      k.at([0, 0, 0], () => void k.s.frame.lathe([[r, 0], [r * 0.9, 0.03], [r * 0.55, 0.036], [0, 0.036]], { sides: 10, weight: 'detail', crease: 25 }), OUT)
      k.quad(i % 3 === 1 ? 'ember' : 'ink', ...rect(-0.004, 0.004, 0.008, r * 0.7, 0.038))
    }, [0, 0, i * 1.3 - 1])
  },
  switches(k: Kit, n: number, gap: number) {
    base(k, n * gap + 0.04, 0.13)
    for (let i = 0; i < n; i++) k.at([(i - (n - 1) / 2) * gap, 0, 0.025], () => {
      bit(k, 'dark', 0, 0, gap * 0.5, 0.07, 0.01)
      k.s.white.bar([0, 0, 0.01], [0, i % 3 ? 0.022 : -0.022, 0.055], 0.007, { sides: 5, weight: 'hair' })
      k.quad(i % 4 === 2 ? 'ember' : 'slit', ...rect(-0.008, 0.042, 0.016, 0.01, 0.002))
    })
  },
  levers(k: Kit, n: number, tall = 0.2) {
    base(k, n * 0.13 + 0.06, 0.34)
    for (let i = 0; i < n; i++) k.at([(i - (n - 1) / 2) * 0.13, 0, 0.025], () => {
      k.quad('dim', ...rect(-0.008, -0.13, 0.016, 0.26, 0.002))
      for (let j = 0; j < 7; j++) k.line([V(0.022, -0.12 + j * 0.04, 0.003), V(0.04, -0.12 + j * 0.04, 0.003)], 'hair', false, 'panel')
      const y = [-0.02, 0.05, -0.07][i % 3]
      k.s.frame.bar([0, y * 0.4, 0], [0, y, tall], 0.012, { sides: 6, weight: 'detail' })
      k.box(i % 2 ? 'orange' : 'white', 0, y, tall + 0.05, 0.085, 0.05, 0.07, { cut: 0.014, weight: 'edge' })
    })
  },
  gauge(k: Kit, r: number, t: number) {
    const ray = (a: number, q: number): Pt => [-Math.cos(a) * r * q, Math.sin(a) * r * q]
    k.at([0, 0, 0], () => void k.s.frame.lathe([[r, 0], [r, 0.03], [r * 0.84, 0.045], [r * 0.8, 0.02], [0, 0.02]], { sides: 14, weight: 'edge', crease: 25 }), OUT)
    for (let i = 0; i < 9; i++) k.trace(i > 6 ? 'ember' : 'ink', [ray(-0.6 + i * 0.54, 0.62), ray(-0.6 + i * 0.54, 0.74)], 0.004, 0.022)
    k.trace('ember', [[0, 0], ray(-0.6 + t * 4.3, 0.58)], 0.006, 0.024)
  },
  /** Glowing paths with bent corners, like a plan of the ship's wiring. */
  circuit(k: Kit, w: number, h: number, seed: number) {
    const r = dice(seed + 1), n = 5, gap = (h - 0.14) / (n - 1)
    k.plate('hull', cut(w, h, 0.07, 'two', -h / 2), 0.03, 0.012, 'edge')
    k.at([0, 0, 0.032], () => {
      for (let i = 0; i < n; i++) {
        const y = -h / 2 + 0.07 + gap * i, a = -w / 2 + 0.06 + r() * w * 0.12, b = w / 2 - 0.06 - r() * w * 0.12, m = a + (b - a) * (0.3 + r() * 0.35)
        const step = Math.min(0.055, gap * 0.8), up = y + step * (i === n - 1 ? -0.7 : 0.7), color = i === 2 ? 'ember' : 'amber'
        k.trace(color, [[a, y], [m, y], [m + step, up], [b, up]], 0.007)
        k.quad(color, ...rect(a - 0.012, y - 0.012, 0.024, 0.024, 0.004))
        k.trace(color, [[b, up - 0.012], [b + 0.03, up - 0.012], [b + 0.03, up + 0.012], [b, up + 0.012]], 0.005, 0.004, true)
      }
    })
  },
}

/** Claude's own little figure, in blocks: twelve wide and eight high. */
export function clawd(k: Kit, u = 0.042) {
  const block = (x: number, y: number, w: number, h: number, d: number) => k.box('clawd', x * u, y * u, 0, w * u, h * u, d * u, { bevel: 0.006, weight: 'edge' })
  block(0, 5, 8, 6, 4)
  for (const s of [-1, 1]) {
    block(s * 5, 5, 2, 2, 2.6)
    for (const x of [1.5, 3.5]) block(s * x, 1, 1, 2, 1.4)
    k.box('dark', s * 2.5 * u, 6.5 * u, 2 * u, u, u, 0.012, { bevel: 0.002, weight: 'hair' })
  }
}
