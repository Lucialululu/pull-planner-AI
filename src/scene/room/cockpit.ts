import * as THREE from 'three'
import { chair } from './chair'
import { cut, lerp, range, rect, V, type Kit, type P, type Pt, type Skin } from './kit'
import { clawd, on, tools } from './parts'

const UP = V(0, 1, 0)
const both = (fn: (s: number) => void) => { fn(-1); fn(1) }

/** The hatch in the ceiling that leads up to the telescope: how high, how far forward, its radius, and the length of the shaft above it. */
export const HATCH = { y: 3.2, z: -1, r: 0.5, shaft: 1.5 }
/** Where the screens hang on each side of the seat; `turn` faces them to it. */
const RACK = { x: 2.14, y: 2.1, z: -1.14, lean: -0.04, turn: 0.6, scale: 0.7 }

/** A thin floating screen: glass in a slim rim with lit corners, held by a joint at its back. */
function floating(k: Kit, w: number, h: number, sheet: string, px: number, seed: number) {
  const rim = cut(w + 0.05, h + 0.05, 0.065, 'two', -h / 2 - 0.025)
  k.plate('frame', rim, 0.05, 0.012, 'edge', -0.03)
  k.band('rim', rim, 0.012, 0.03, 0.004)
  k.box('panel', 0, 0, -0.06, w * 0.4, h * 0.4, 0.07, { cut: 0.04, weight: 'edge' })
  both((s) => k.box('white', s * (w / 2 + 0.03), -s * h * 0.28, 0, 0.035, h * 0.2, 0.05, { cut: 0.008 }))
  k.at([0, 0, 0.021], () => k.screen(sheet, cut(w, h, 0.05, 'two', -h / 2), w, h, px, seed))
}

/** The canopy: four frames, each a little narrower than the one behind, and the beams between them. */
function canopy(k: Kit) {
  const SILL = 1.15
  const frames = [[3.0, 4.2, 4.4, 2.25, 2.3, 3.4], [0.5, 4.15, 4.32, 2.2, 2.25, 3.35], [-1.9, 3.5, 3.68, 2.1, 1.95, 3.18], [-3.75, 2.45, 2.68, 1.9, 1.55, 2.86]]
    .map(([z, sill, middle, my, roof, ry]) => [V(-sill, SILL, z), V(-middle, my, z), V(-roof, ry, z), V(roof, ry, z), V(middle, my, z), V(sill, SILL, z)])
  const inwards = (a: THREE.Vector3, b: THREE.Vector3) => V(0, 1.7, (a.z + b.z) / 2).sub(a.clone().add(b).multiplyScalar(0.5))
  const beam = (a: THREE.Vector3, b: THREE.Vector3, w: number, d: number, step: number, to = inwards(a, b)) => k.beam('frame', a, b, to, w, d, { slots: true, step })

  frames.forEach((p, i) => {
    for (let j = 0; j < 5; j++) {
      const roof = j === 2, clamps = i === 2 && j % 2 === 0 ? [] : i === 3 && roof ? [] : roof ? [0.2, 0.8] : [0.5]
      k.beam('frame', p[j], p[j + 1], inwards(p[j], p[j + 1]), i === 2 ? 0.15 : 0.11, 0.13, { weight: 'contour', slots: true, lights: i > 0 && !roof, clamps, step: 0.32 })
    }
    for (const j of [1, 2, 3, 4]) k.at(p[j].toArray(), () => {
      k.box('panel', 0, 0, 0.2, 0.34, 0.34, 0.36, { cut: 0.1, weight: 'edge' })
      k.at([0, 0, 0.2], () => on.port(k, 0.09))
    })
  })
  for (let i = 0; i < 3; i++) for (let j = 0; j < 6; j++) beam(frames[i][j], frames[i + 1][j], j === 0 || j === 5 ? 0.09 : 0.075, 0.09, 0.4)
  const [, , p, q] = frames, half = (a: number, b: number, of: THREE.Vector3[]) => of[a].clone().lerp(of[b], 0.5)
  for (const [a, b] of [[0, 1], [1, 2], [4, 3], [5, 4]]) beam(half(a, b, p), half(a, b, q), 0.045, 0.06, 0.4, inwards(p[a], q[b]))
  beam(p[2].clone().lerp(q[2], 0.5), p[3].clone().lerp(q[3], 0.5), 0.045, 0.07, 0.36, V(0, -1, 0.3))
  both((s) => beam(V(s * 0.72, 3.18, -1.9), V(s * 0.52, 2.86, -3.75), 0.06, 0.08, 0.45, V(0, -1, 0.3)))

  // walls below the windows
  const wall = (a: THREE.Vector3, b: THREE.Vector3) => k.s.hull.sheet((u, v) => a.clone().lerp(b, u).setY(lerp(-0.2, SILL, v)), 1, 1, { weight: 'detail' })
  for (let i = 0; i < 3; i++) for (const s of [0, 5]) wall(frames[i][s], frames[i + 1][s])
  wall(q[0], q[5])
}

function ceiling(k: Kit) {
  const { y, z, r, shaft } = HATCH, circle = (q: number): Pt[] => range(0, 1, 12).slice(0, 12).map((t) => [Math.cos((t + 0.5 / 12) * Math.PI * 2) * q, Math.sin((t + 0.5 / 12) * Math.PI * 2) * q])
  k.at([0, y, z], () => {
    k.wall('hull', [[-1.4, -0.9], [1.4, -0.9], [1.4, 4], [-1.4, 4]], [circle(r)])
    k.frame('frame', circle(r), [[0, -0.1], [0, 0.08], [0.05, 0.12], [0.13, 0.12], [0.17, 0.07], [0.17, 0]], 'contour')
    k.belongs('upcoming', () => { k.band('ember', circle(r), 0.002, 0.03, 0.09); k.band('rim', circle(r), 0.055, 0.075, 0.123) })
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; k.at([Math.cos(a) * (r + 0.09), Math.sin(a) * (r + 0.09), 0.12], () => k.box('white', 0, 0, 0.03, 0.13, 0.12, 0.04, { cut: 0.03, weight: 'edge' }), [0, 0, a + Math.PI / 2]) }
    both((s) => {
      k.at([s * 0.98, -0.42, 0.002], () => tools.circuit(k, 0.5, 0.62, 3 + s))
      k.at([s * 0.98, 0.3, 0.002], () => tools.circuit(k, 0.5, 0.6, 8 + s))
      k.at([s * 0.98, 0.85, 0.002], () => tools.keys(k, 0.5, 0.3, 7, 3, 20 + s))
      k.at([s * 0.98, -0.8, 0.002], () => tools.switches(k, 7, 0.062))
      // two short rails to pull yourself up
      k.s.white.bar([s * 0.68, -0.25, 0.14], [s * 0.68, 0.25, 0.14], 0.018, { sides: 6, weight: 'detail' })
      for (const q of [-0.25, 0.25]) k.s.white.bar([s * 0.68, q, 0], [s * 0.68, q, 0.15], 0.018, { sides: 6, weight: 'detail' })
    })
  }, [Math.PI / 2, 0, 0])

  // the shaft above it: a ladder, and rings of light
  k.at([0, y, z], () => k.belongs('upcoming', () => {
    k.s.panel.lathe([[r, 0], [r, shaft]], { sides: 12, open: true, weight: 'detail', crease: 20 })
    for (const q of [0.3, 0.75, 1.2]) k.glow('light', new THREE.CylinderGeometry(r - 0.01, r - 0.01, 0.035, 12, 1, true).translate(0, q, 0))
    both((s) => k.s.white.bar([s * 0.17, -0.02, -r + 0.1], [s * 0.17, shaft, -r + 0.1], 0.02, { sides: 6, weight: 'edge' }))
    for (let q = 0.1; q < shaft; q += 0.2) k.s.white.bar([-0.17, q, -r + 0.1], [0.17, q, -r + 0.1], 0.015, { sides: 6, weight: 'detail' })
    k.lamp('point', [0, 0.5, 0.1], '#ffe6cf', 5, 3.2)
  }))

  // equipment and cables under the ceiling, in front of the hatch
  const cable = (m: Skin, a: P, b: P, sag: number, thick = 0.016) => {
    const p = range(0, 1, 7).map((t): P => [lerp(a[0], b[0], t), lerp(a[1], b[1], t) - Math.sin(t * Math.PI) * sag, lerp(a[2], b[2], t)])
    for (let i = 0; i + 1 < p.length; i++) k.s[m].bar(p[i], p[i + 1], thick, { sides: 5, weight: 'detail' })
  }
  k.at([0, 2.95, -1.76], () => {
    k.box('panel', 0, 0, 0, 1.36, 0.27, 0.2, { cut: 0.07, which: 'two', weight: 'edge' })
    k.at([0, 0.035, 0.1], () => tools.switches(k, 6, 0.056))
    k.at([0, -0.075, 0.1], () => on.slits(k, 0.34, 9, -0.02))
    both((s) => {
      k.at([s * 0.42, 0.01, 0.1], () => tools.keys(k, 0.38, 0.17, 9, 3, 7 + s))
      k.box('frame', s * 0.8, 0.02, 0, 0.18, 0.19, 0.18, { cut: 0.04, weight: 'edge' })
      k.at([s * 0.8, 0.02, 0.09], () => on.port(k, 0.06))
      k.quad('strip', ...rect(s * 0.42 - 0.13, -0.128, 0.26, 0.012, 0.103))
    })
  }, [0.12, 0, 0])
  both((s) => {
    cable('dark', [s * 0.6, 3.1, -1.3], [s * 0.76, 3.02, -1.76], 0.1)
    cable('dark', [s * 0.52, 3.1, -1.3], [s * 0.84, 3.02, -1.76], 0.17)
    cable('orange', [s * 0.66, 3.1, -1.3], [s * 0.8, 3.02, -1.76], 0.06)
    cable('dark', [s * 0.88, 2.98, -1.74], [s * 1.75, 3.1, -1.8], 0.16)
    cable('dark', [s * 0.88, 2.94, -1.74], [s * 1.62, 3.12, -1.78], 0.24, 0.012)
    cable('orange', [s * 0.88, 2.96, -1.7], [s * 1.5, 3.12, -1.76], 0.1, 0.012)
  })
}

/** The desk that runs all the way around the seat. */
function desk(k: Kit) {
  const path = [[-2.9, 3], [-2.9, -0.42], [-1.45, -2.4], [1.45, -2.4], [2.9, -0.42], [2.9, 3]].map(([x, z]) => V(x, 0, z))
  const section = [[-1.6, 0], [-0.3, 0], [-0.25, 0.1], [-0.12, 0.62], [0, 0.68], [0, 0.76], [-0.72, 1.02], [-0.88, 1.3], [-1.05, 1.33], [-1.6, 1.24]]
  const parts = path.slice(0, -1).map((a, i) => { const along = path[i + 1].clone().sub(a), long = along.length(); along.normalize(); return { a, along, long, out: along.clone().cross(UP) } })
  const miter = path.map((_, i) => { const a = parts[Math.max(0, i - 1)].out, b = parts[Math.min(parts.length - 1, i)].out, m = a.clone().add(b).normalize(); return m.divideScalar(m.dot(a)) })
  const corner = (i: number, z: number, y: number) => path[i].clone().addScaledVector(miter[i], z).setY(y)
  k.s.hull.loft(path.map((_, i) => section.map(([z, y]) => corner(i, z, y))), { weight: 'edge', crease: 12 })

  parts.forEach((part, i) => {
    // a light edge, a line of ember under it, and short white lights along the back
    k.quad('ember', corner(i, 0.004, 0.665), corner(i + 1, 0.004, 0.665), corner(i + 1, 0.004, 0.682), corner(i, 0.004, 0.682))
    k.s.frame.loft([i, i + 1].map((q) => [corner(q, -0.02, 0.7), corner(q, 0.035, 0.71), corner(q, 0.04, 0.755), corner(q, 0, 0.79), corner(q, -0.05, 0.785)]), { weight: 'edge', crease: 12 })
    const n = Math.round(part.long / 0.3), back = (z: number, y: number, t: number) => corner(i, z, y).lerp(corner(i + 1, z, y), t)
    for (let j = 0; j < n; j++) { const a = (j + 0.2) / n, b = (j + 0.8) / n; k.quad('strip', back(-0.9, 1.31, a), back(-0.9, 1.31, b), back(-0.935, 1.316, b), back(-0.935, 1.316, a)) }
  })

  /** Three surfaces of one part of the desk, `u` along it from 0 to 1: the top, the slope behind it, and the front below. */
  const face = (i: number, u: number, fn: () => void) => { const s = parts[i]; k.basis(s.a.clone().addScaledVector(s.along, u * s.long), s.along, UP, s.out, fn) }
  const top = (i: number, u: number, y: number, fn: () => void) => face(i, u, () => k.at([0, 0.762, 0], () => k.at([0, y, 0.003], fn), [-1.224, 0, 0]))
  const slope = (i: number, u: number, y: number, fn: () => void) => face(i, u, () => k.at([0, 1.022, -0.72], () => k.at([0, y, 0.003], fn), [-0.519, 0, 0]))
  const front = (i: number, u: number, fn: () => void) => face(i, u, () => k.at([0, 0.1, -0.25], () => k.at([0, 0.28, 0.003], fn), [0.245, 0, 0]))

  both((s) => {
    // straight ahead
    const c = (x: number) => 0.5 + (s * x) / 2.9
    slope(2, c(1.22), 0.17, () => tools.radar(k, 0.155))
    top(2, c(1.17), 0.38, () => tools.keys(k, 0.44, 0.34, 7, 5, 30 + s))
    top(2, c(0.7), 0.42, () => tools.knobs(k, 4, 0.1))
    top(2, c(0.7), 0.24, () => tools.switches(k, 6, 0.062))
    top(2, c(1.05), 0.12, () => tools.switches(k, 9, 0.062))
    top(2, c(0.6), 0.09, () => tools.keys(k, 0.36, 0.11, 8, 1, 44 + s))
    front(2, c(1.15), () => on.vent(k, 0.5, 0.36, 5))
    front(2, c(0.62), () => on.hatch(k, 0.42, 0.36))

    // the corners; `m` is so many metres along them, counted from the front window
    const j = s < 0 ? 1 : 3, m = (q: number) => (s < 0 ? 1 - q / 2.454 : q / 2.454)
    slope(j, m(0.38), 0.16, () => tools.keys(k, 0.36, 0.2, 7, 3, 12 + s))
    slope(j, m(0.92), 0.16, () => tools.radar(k, 0.14))
    slope(j, m(1.4), 0.16, () => tools.knobs(k, 4, 0.09))
    slope(j, m(1.95), 0.16, () => tools.keys(k, 0.5, 0.2, 10, 3, 15 + s))
    if (s > 0) {
      // a wide screen let flat into the desk, beside the standing ones, with rows of keys along it
      top(j, m(1.76), 0.385, () => k.belongs('quarters', () => {
        const rim = cut(1.08, 0.56, 0.09, 'two', -0.28)
        k.plate('frame', rim, 0.03, 0.012, 'edge')
        k.band('rim', rim, -0.022, -0.008, 0.033)
        k.at([0, 0, 0.032], () => k.screen('lying', cut(1.0, 0.48, 0.06, 'two', -0.24), 1.0, 0.48, 1100, 11))
      }))
      top(j, m(1.62), 0.055, () => tools.keys(k, 0.72, 0.075, 15, 1, 58))
      top(j, m(1.9), 0.715, () => tools.keys(k, 0.66, 0.07, 14, 1, 59))
      top(j, m(0.89), 0.46, () => tools.keys(k, 0.46, 0.36, 7, 5, 57))
      top(j, m(0.89), 0.17, () => tools.switches(k, 7, 0.062))
      top(j, m(0.36), 0.42, () => tools.levers(k, 3, 0.19))
      top(j, m(0.36), 0.14, () => tools.knobs(k, 3, 0.1))
    } else {
      top(j, m(0.38), 0.42, () => tools.keys(k, 0.38, 0.36, 6, 5, 50))
      top(j, m(0.98), 0.42, () => tools.levers(k, 4, 0.19))
      top(j, m(0.7), 0.12, () => tools.switches(k, 14, 0.066))
      top(j, m(1.76), 0.42, () => tools.circuit(k, 0.92, 0.5, 33))
      top(j, m(1.8), 0.08, () => tools.keys(k, 0.86, 0.08, 18, 1, 57))
      top(j, m(1.76), 0.72, () => tools.switches(k, 12, 0.062))
    }
    front(j, m(0.5), () => on.vent(k, 0.6, 0.38, 5))
    front(j, m(1.24), () => on.hatch(k, 0.62, 0.38))
    front(j, m(1.98), () => on.vent(k, 0.6, 0.38, 5))

    // the long sides
    const e = s < 0 ? 0 : 4, at = (d: number) => (s < 0 ? 1 - d / 3.42 : d / 3.42)
    top(e, at(0.42), 0.34, () => tools.circuit(k, 0.62, 0.44, 21 + s))
    top(e, at(0.95), 0.42, () => tools.gauge(k, 0.095, 0.7))
    top(e, at(1.18), 0.42, () => tools.gauge(k, 0.095, 0.35))
    top(e, at(1.07), 0.2, () => tools.knobs(k, 5, 0.092))
    top(e, at(1.65), 0.34, () => tools.keys(k, 0.56, 0.44, 8, 6, 70 + s))
    top(e, at(2.3), 0.34, () => tools.keys(k, 0.6, 0.44, 9, 6, 75))
    top(e, at(0.8), 0.07, () => tools.switches(k, 16, 0.066))
    slope(e, at(0.3), 0.17, () => tools.keys(k, 0.4, 0.2, 8, 3, 81 + s))
    slope(e, at(0.8), 0.17, () => tools.switches(k, 6, 0.062))
    slope(e, at(1.3), 0.17, () => tools.knobs(k, 4, 0.09))
    slope(e, at(1.8), 0.17, () => tools.radar(k, 0.14))
    front(e, at(0.42), () => on.hatch(k, 0.62, 0.38))
    front(e, at(1.18), () => on.vent(k, 0.66, 0.38, 5))
    front(e, at(1.95), () => on.vent(k, 0.7, 0.38, 5))

    // small lamps over the desks
    k.lamp('point', [s * 2.75, 1.42, 0.25], '#e8ebf0', 1.1, 2.4)
    k.lamp('point', [s * 1.35, 1.6, -1.9], '#e8ebf0', 1.4, 2)
  })
}

/** The dashboard in the middle: a glowing half round behind the seat. */
function dashboard(k: Kit) {
  const n = 20, half = (x: number, y: number, z = 0) => range(0, 1, n).map((q) => V(Math.cos(q * Math.PI) * x, Math.sin(q * Math.PI) * y, z))
  k.at([0, 0.77, -1.98], () => {
    k.s.panel.loft([half(0.98, 0.66), half(1.02, 0.7, -0.05), half(1.02, 0.7, -0.5), half(0.86, 0.5, -0.85)], { weight: 'edge', crease: 14 })
    k.s.frame.loft([half(0.98, 0.66), half(0.95, 0.635, 0.05), half(0.87, 0.565, 0.05), half(0.84, 0.54, 0.02)], { weight: 'edge', crease: 14, open: true })
    const a = half(0.853, 0.55, 0.052), b = half(0.868, 0.563, 0.052)
    for (let i = 0; i < n; i++) k.quad('ember', a[i], a[i + 1], b[i + 1], b[i])
    for (let i = 1; i < n - 1; i += 2) { const t = ((i + 0.5) / n) * Math.PI, p = (e: number, x: number, y: number) => V(Math.cos(t + e) * x, Math.sin(t + e) * y, 0.053); k.quad('strip', p(-0.05, 0.9, 0.592), p(0.05, 0.9, 0.592), p(0.05, 0.92, 0.609), p(-0.05, 0.92, 0.609)) }
    k.at([0, 0, 0.022], () => k.screen('arc', half(0.84, 0.54).map((p): Pt => [p.x, p.y]), 1.68, 0.54, 1300))
    // the body under it
    k.box('hull', 0, -0.4, 0, 1.9, 0.76, 0.12, { cut: 0.1, which: 'top', weight: 'contour' })
    k.box('frame', 0, -0.015, 0.04, 2.0, 0.05, 0.2, { cut: 0.012, weight: 'edge' })
    both((s) => {
      k.at([s * 0.68, -0.34, 0.06], () => on.hatch(k, 0.44, 0.36))
      k.at([s * 0.3, -0.34, 0.06], () => on.vent(k, 0.24, 0.36, 5))
    })
  })
}

type Screen = { sheet: string; x: number; y: number; z: number; w: number; h: number; lean: number; px: number; seed: number; roll?: number; yaw?: number }
/** The screens follow the curve of the roof: the upper ones lean in over the lower ones, all held from the ledge behind. `x` counts towards the window. */
function rack(k: Kit, s: number, list: Screen[]) {
  k.at([s * RACK.x, RACK.y, RACK.z], () => {
    const back = -1.72, shoulder: P = [-s * 0.12, 0.72, back + 0.22]
    k.s.frame.bar([0, -1.09, back], [0, 0.35, back], 0.055, { sides: 8, weight: 'edge' }).bar([0, 0.35, back], shoulder, 0.05, { sides: 8, weight: 'edge' })
    k.at([0, -1.09, back], () => void k.s.panel.lathe([[0.2, 0], [0.18, 0.06], [0.08, 0.1], [0.07, 0.2]], { sides: 10, weight: 'edge', crease: 20 }))
    for (const { sheet, x: from, y, z, w, h, lean, px, seed, roll = 0, yaw = 0 } of list) {
      const x = -s * from, start: P = y > 0.2 ? shoulder : [0, y, back], elbow: P = [x * 0.6, y + 0.04, z - 0.5]
      k.box('white', start[0], start[1], start[2] + 0.06, 0.16, 0.12, 0.16, { cut: 0.03, weight: 'edge' })
      k.s.panel.bar(start, elbow, 0.036, { sides: 6, weight: 'edge' }).bar(elbow, [x, y, z - 0.1], 0.03, { sides: 6, weight: 'edge' })
      k.box('orange', elbow[0], elbow[1], elbow[2] + 0.05, 0.1, 0.1, 0.1, { cut: 0.028, weight: 'edge' })
      k.at([x, y, z], () => floating(k, w, h, sheet, px, seed), [lean, -s * yaw, s * roll])
    }
  }, [RACK.lean, -s * RACK.turn, 0], RACK.scale)
}

/** The control room: x to the right, y up, looking towards -z, the seat at the origin. */
export function cockpit(k: Kit) {
  canopy(k)
  ceiling(k)
  desk(k)
  dashboard(k)
  k.at([0, 0, -0.12], () => chair(k), [0, 0, 0], 0.88)
  both((s) => {
    // the floor: two lines of light, and grids beside them
    k.quad('ember', V(s * 0.62, 0.006, 3), V(s * 0.65, 0.006, 3), V(s * 0.65, 0.006, -2.1), V(s * 0.62, 0.006, -2.1))
    for (let z = 1.5; z > -2.0; z -= 0.09) k.box('panel', s * 0.98, 0.006, z, 0.5, 0.012, 0.04, { weight: 'hair', bevel: 0.003 })
  })
  k.belongs('archive', () => rack(k, -1, [
    { sheet: 'stats', x: -0.05, y: 0.6, z: 0.16, w: 1.24, h: 0.95, lean: 0.24, roll: 0.085, px: 960, seed: 3, yaw: 0.14 },
    { sheet: 'figure', x: 0.53, y: -0.46, z: 0, w: 1.08, h: 0.86, lean: -0.05, px: 980, seed: 4 },
    { sheet: 'shell', x: -0.5, y: -0.46, z: 0.1, w: 0.86, h: 0.86, lean: -0.05, px: 780, seed: 2, yaw: 0.24 },
  ]))
  k.belongs('quarters', () => rack(k, 1, [
    { sheet: 'planet', x: 0.36, y: 0.59, z: 0.12, w: 1.4, h: 0.93, lean: 0.24, roll: 0.085, px: 1200, seed: 9 },
    { sheet: 'route', x: 0.3, y: -0.48, z: 0, w: 1.4, h: 0.93, lean: -0.05, px: 1200, seed: 3 },
  ]))
  // Claude has found the warmest place
  k.at([1.62, 0.01, -1.1], () => clawd(k), [0, -0.38, 0])
  k.lamp('spot', [0, 3.05, 1.2], '#eef0f4', 24, 10, { to: [0, 0.6, -2.4], angle: 1.15 })
}
