import * as THREE from 'three'
import type { Sketch } from '../lines/Sketch'

type P = [number, number, number]
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
/** The same row of numbers every time, so a plant looks the same on every visit. */
export function dice(seed: number) {
  let n = seed * 7919
  return (from = 0, to = 1) => { n += 1; const v = Math.sin(n * 12.9898) * 43758.5453; return from + (to - from) * (v - Math.floor(v)) }
}
const GREENS = ['#5d8a45', '#477a48', '#7f9b48', '#356349']

// ------------------------------------------------------------------ plants

/** A folded leaf from the origin: `long` along z, rising by `up` at its start and falling by `droop` at its tip. */
function leaf(s: Sketch, long: number, wide: number, up: number, droop: number, hex: string, n = 4) {
  const out: number[] = []
  const at = (t: number, side: number) => {
    const w = wide * Math.sin(Math.PI * Math.pow(Math.min(1, t * 0.94 + 0.06), 0.75)) * 0.5
    return V(side * w, up * t - droop * t * t + Math.abs(side) * w * 0.35, long * t * (1 - 0.12 * droop * t))
  }
  for (let i = 0; i < n; i++) for (const k of [-1, 1]) {
    const a = at(i / n, 0), b = at(i / n, k), c = at((i + 1) / n, k), d = at((i + 1) / n, 0)
    for (const q of [a, b, c, a, c, d]) out.push(q.x, q.y, q.z)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(out, 3))
  s.paint('leaf', hex, () => s.solid(g))
}

/** A pot with a ring of light. Its plant stands on `h`. */
export function pot(s: Sketch, r: number, h: number, hex = '#5b433d', sides = 8) {
  s.paint('panel', hex, () => s.lathe([[r * 0.72, 0], [r, h * 0.8], [r, h], [r * 0.86, h], [r * 0.86, h - 0.08]], { sides }))
  s.paint('plain', '#2a1712', () => s.at([0, h - 0.08, 0], () => s.solid(new THREE.CircleGeometry(r * 0.88, sides).rotateX(-Math.PI / 2))))
  s.pane('ember', new THREE.CylinderGeometry(r * 1.02, r * 0.99, h * 0.09, sides, 1, true).translate(0, h * 0.72, 0))
}

/** Long arching leaves on a bent trunk. */
export function palm(s: Sketch, high: number, seed: number, leaves = 9, long = 1.5) {
  const d = dice(seed), lean = d(-0.35, 0.35), n = 4
  const on = (t: number) => V(lean * t * t, high * t, lean * 0.4 * t)
  s.paint('bark', '#7a5540', () => { for (let i = 0; i < n; i++) { const a = on(i / n), b = on((i + 1) / n); s.bar(a.toArray() as P, b.toArray() as P, 0.1 - 0.012 * i, { sides: 5 }) } })
  const top = on(1)
  for (let i = 0; i < leaves; i++) s.at([top.x, top.y - 0.03, top.z], () => leaf(s, long * d(0.8, 1.15), 0.46, d(0.55, 1), d(1, 1.7), GREENS[i % 3]), [0, (i / leaves) * Math.PI * 2 + d(-0.25, 0.25), 0])
}

/** Broad leaves straight from the soil. */
export function bush(s: Sketch, size: number, seed: number, leaves = 10, greens = GREENS) {
  const d = dice(seed)
  for (let i = 0; i < leaves; i++) s.at([0, 0, 0], () => leaf(s, size * d(0.45, 0.85), size * d(0.28, 0.42), size * d(0.7, 1.5), size * d(0.2, 0.7), greens[Math.floor(d(0, greens.length))], 3), [0, i * 2.4 + d(-0.3, 0.3), 0])
}

/** Stiff upright blades. */
export function blades(s: Sketch, size: number, seed: number, n = 9) {
  const d = dice(seed)
  for (let i = 0; i < n; i++) s.at([d(-0.12, 0.12) * size, 0, d(-0.12, 0.12) * size], () => leaf(s, size * d(0.08, 0.3), size * 0.14, size * d(0.7, 1.15), 0, i % 3 ? '#4d7f55' : '#a3ab58', 3), [0, d(0, 6.3), 0])
}

/** Strands with leaves that hang from the origin. */
export function vine(s: Sketch, long: number, seed: number) {
  const d = dice(seed), n = Math.max(3, Math.round(long / 0.24))
  let x = 0, z = 0
  for (let i = 0; i < n; i++) {
    const x1 = x + d(-0.06, 0.06), z1 = z + d(-0.03, 0.03), y = (-long * i) / n
    s.paint('bark', '#47603a', () => s.bar([x, y, z], [x1, (-long * (i + 1)) / n, z1], 0.022, { sides: 3 }))
    for (const k of [0, 1]) s.at([x, y - 0.05, z], () => leaf(s, d(0.2, 0.36), 0.2, 0.08, 0.3, GREENS[Math.floor(d(0, 4))], 2), [0, i * 1.9 + k * 3.1, 0])
    x = x1; z = z1
  }
}

// ------------------------------------------------------------------ carpets and furniture

/** A carpet of rings inside each other, from the outside in; radius and colour. */
export function rug(s: Sketch, rings: [number, string][], sides = 20) {
  rings.forEach(([r, hex], i) => s.paint('carpet', hex, () => {
    const inner = rings[i + 1]?.[0] ?? 0
    s.solid((inner ? new THREE.RingGeometry(inner, r, sides) : new THREE.CircleGeometry(r, sides)).rotateX(-Math.PI / 2).translate(0, 0.012, 0))
  }, true))
}
/** A long carpet along z with a border, a row of lozenges and fringes. */
export function runner(s: Sketch, w: number, long: number, main = '#8f2f1f', edge = '#c79a6c') {
  const flat = (x: number, z: number, a: number, b: number, hex: string) => s.paint('carpet', hex, () => s.solid(new THREE.PlaneGeometry(a, b).rotateX(-Math.PI / 2).translate(x, 0.012, z)), true)
  const rim = 0.16
  flat(0, 0, w - rim * 2, long - rim * 2, main)
  for (const k of [-1, 1]) { flat(k * (w - rim) / 2, 0, rim, long, edge); flat(0, k * (long - rim) / 2, w - rim * 2, rim, edge) }
  const n = Math.floor(long / 1.1)
  for (let i = 0; i < n; i++) s.at([0, 0.02, -long / 2 + (long * (i + 0.5)) / n], () => s.paint('carpet', edge, () => s.solid(new THREE.CircleGeometry(w * 0.2, 4).rotateX(-Math.PI / 2)), true))
}

/** A soft square cushion, leaning. */
export function cushion(s: Sketch, at: P, turn: number, hex: string, size = 0.46) {
  s.at(at, () => s.paint('cloth', hex, () => s.at([0, size * 0.42, 0], () => {
    s.solid(new THREE.OctahedronGeometry(size * 0.62, 1))
  }, [0, 0, 0], [1, 0.95, 0.42])), [0, turn, 0])
}

/** A flat round cushion to sit on, on the floor. */
export function pouf(s: Sketch, at: P, r: number, hex: string, button = '#c79a6c') {
  s.at(at, () => {
    s.paint('cloth', hex, () => s.lathe([[r * 0.8, 0], [r, r * 0.16], [r * 0.96, r * 0.4], [r * 0.7, r * 0.54], [r * 0.12, r * 0.48], [0.001, r * 0.48]], { sides: 9 }))
    s.paint('plain', button, () => s.at([0, r * 0.5, 0], () => s.drum(r * 0.13, r * 0.09, 0.03, { sides: 6 })))
  })
}
/** A ball of flat faces in two colours, like a small world. */
export function world(s: Sketch, r: number, sea: string, land: string, seed: number) {
  const g = new THREE.IcosahedronGeometry(r, 2), p = g.getAttribute('position'), parts: number[][] = [[], []]
  for (let i = 0; i < p.count; i += 3) {
    const m = [0, 1, 2].map((k) => (p.getComponent(i, k) + p.getComponent(i + 1, k) + p.getComponent(i + 2, k)) / (3 * r))
    const on = Math.sin(m[0] * 3.1 + seed) + Math.sin(m[1] * 3.7 + seed * 2) + Math.sin(m[2] * 3.3 + seed * 3) > 0.55 ? 1 : 0
    for (let k = i; k < i + 3; k++) parts[on].push(p.getX(k), p.getY(k), p.getZ(k))
  }
  parts.forEach((list, i) => { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(list, 3)); s.paint('plain', i ? land : sea, () => s.solid(q)) })
}

export function mug(s: Sketch, at: P, hex: string) {
  s.at(at, () => {
    s.paint('plain', hex, () => s.drum(0.065, 0.075, 0.15, { sides: 6 }))
    s.paint('plain', hex, () => s.at([0.1, 0.075, 0], () => s.box(0.06, 0.09, 0.025)))
  })
}

export function crate(s: Sketch, at: P, size: P, turn: number, hex: string) {
  s.at([at[0], at[1] + size[1] / 2, at[2]], () => s.paint('crate', hex, () => s.box(...size)), [0, turn, 0])
}

/** A machine that sells snacks: a lit window with rows of cans, and a hatch below. */
export function vending(s: Sketch, hex: string, seed: number) {
  const d = dice(seed), cans = ['#d9562b', '#e0c08a', '#4f8d86', '#a53d56', '#7f9b48']
  s.paint('metal', hex, () => {
    s.at([0, 0.06, 0], () => s.at([0, 1.17, 0], () => s.box(1.5, 2.34, 0.8)))
    s.at([0.56, 1.35, 0.42], () => s.box(0.28, 0.9, 0.06))
  })
  s.paint('plain', '#170d0c', () => { s.at([-0.15, 1.45, 0.41], () => s.box(1.02, 1.42, 0.03)); s.at([-0.15, 0.42, 0.41], () => s.box(0.9, 0.28, 0.03)) })
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 5; c++) if (d() > 0.14) s.at([-0.55 + c * 0.2, 0.87 + r * 0.34, 0.45], () => s.paint('plain', cans[Math.floor(d(0, 5))], () => s.box(0.12, 0.2, 0.06)))
    s.pane('ember', new THREE.PlaneGeometry(0.98, 0.03).translate(-0.15, 0.8 + r * 0.34, 0.47))
  }
  for (let i = 0; i < 3; i++) s.pane('ember', new THREE.PlaneGeometry(0.12, 0.06).translate(0.56, 1.6 - i * 0.18, 0.46))
  s.pane('ember', new THREE.PlaneGeometry(1.3, 0.09).translate(0, 2.3, 0.415))
}

/** Cloth that hangs from a rod: a long pointed one with a dial on it, or a short one with a frayed edge and slanted bars. */
export function banner(s: Sketch, w: number, h: number, hex: string, sign: string, frayed = false) {
  s.paint('metal', '#8d6d5b', () => s.bar([-w / 2 - 0.16, 0, 0.1], [w / 2 + 0.1, 0, 0.1], 0.045, { sides: 5 }))
  // folds, so that it does not hang like a board
  const strips = frayed ? 6 : 4, d = dice(Math.round(w * 100)), ends = Array.from({ length: strips + 1 }, () => d(-0.22, 0.12))
  const z = (i: number) => 0.06 + (i % 2) * 0.12
  for (let i = 0; i < strips; i++) {
    const a = -w / 2 + (w * i) / strips, b = a + w / strips
    const low = (x: number, k: number) => -h - (frayed ? ends[k] : 0.5 * (1 - Math.abs(x) / (w / 2)) + ends[k] * 0.4)
    s.paint('cloth', hex, () => s.sheet((u, v) => { const x = a + (b - a) * u; return V(x, low(x, i + u) * (1 - v), z(i) + (z(i + 1) - z(i)) * u) }, 1, 1))
  }
  s.paint('cloth', sign, () => {
    const bar = (x: number, y: number, long: number, wide: number, turn = 0) => s.at([x, y, 0.21], () => s.solid(new THREE.PlaneGeometry(long, wide)), [0, 0, turn])
    if (frayed) for (const k of [0, 1, 2]) bar(w * (0.06 - 0.04 * k), -h * (0.3 + 0.2 * k), w * (0.62 - 0.13 * k), 0.13, 0.5)
    else {
      s.at([0, -h * 0.3, 0.21], () => {
        s.solid(new THREE.RingGeometry(w * 0.2, w * 0.28, 8))
        s.solid(new THREE.CircleGeometry(w * 0.12, 4))
      })
      bar(-w * 0.04, -h * 0.55, w * 0.62, 0.1)
      bar(-w * 0.13, -h * 0.61, w * 0.44, 0.1)
      bar(w * 0.05, -h * 0.82, w * 0.3, 0.1)
    }
  })
}

// ------------------------------------------------------------------ things that move

/** A little robot that sweeps the floor; it looks along z. */
export function sweeper(s: Sketch) {
  s.paint('metal', '#b98f6d', () => s.lathe([[0.3, 0.06], [0.36, 0.14], [0.34, 0.3], [0.2, 0.4], [0.001, 0.42]], { sides: 8 }))
  s.paint('plain', '#2b1d1b', () => { s.at([0, 0.5, 0.02], () => s.box(0.3, 0.2, 0.22)); s.bar([0, 0.38, 0], [0, 0.46, 0], 0.05, { sides: 4 }) })
  s.paint('cloth', '#d8b48c', () => s.lathe([[0.42, 0], [0.34, 0.1], [0.3, 0.1]], { sides: 8 }))
  for (const k of [-1, 1]) s.pane('ember', new THREE.PlaneGeometry(0.07, 0.09).translate(k * 0.07, 0.5, 0.135))
  s.paint('metal', '#8d6d5b', () => s.bar([0.1, 0.6, -0.02], [0.1, 0.82, -0.05], 0.014, { sides: 3 }))
  s.pane('ember', new THREE.OctahedronGeometry(0.045).translate(0.1, 0.85, -0.05))
}

/** A small ship made of pale light; its nose points along z. */
export function hologram(s: Sketch) {
  const face = (hex: string, ...p: P[]) => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(p.flat(), 3))
    s.paint('plain', hex, () => s.solid(g))
  }
  const nose: P = [0, 0, 1.15], up: P = [0, 0.3, -0.25], down: P = [0, -0.16, -0.2], back: P = [0, 0.08, -0.8]
  for (const k of [-1, 1]) {
    const side: P = [k * 0.24, 0, -0.1], tip: P = [k * 0.95, -0.06, -0.85], tail: P = [k * 0.26, 0, -0.7]
    face(k < 0 ? '#ffe9cf' : '#d9a987', nose, side, up)
    face(k < 0 ? '#ffe9cf' : '#d9a987', up, side, tail, up, tail, back)
    face('#8f5a44', nose, side, down, down, side, tail, down, tail, back)
    face('#f08a4e', side, tip, tail)
    s.pane('ember', new THREE.BoxGeometry(0.12, 0.1, 0.12).translate(k * 0.13, 0.06, -0.8))
  }
}
