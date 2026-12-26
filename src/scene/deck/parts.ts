import * as THREE from 'three'
import { Sketch, type Weight } from '../lines/Sketch'

type P = [number, number, number]
/** Points of a flat outline, x and y. */
export type Flat = [number, number][]
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)

// ------------------------------------------------------------------ walls and openings

/** Points on part of a circle; `from` and `to` in radians, counted clockwise from the left. */
const bow = (x: number, y: number, r: number, from: number, to: number, n: number): Flat =>
  Array.from({ length: n + 1 }, (_, i) => { const a = from + ((to - from) * i) / n; return [x - Math.cos(a) * r, y + Math.sin(a) * r] })
/** A doorway standing on y = 0 whose upper corners are quarter circles; with r = w / 2 it is a full arch. */
export function archway(w: number, h: number, r: number, n = 18): Flat {
  const left = bow(-w / 2 + r, h - r, r, 0, Math.PI / 2, n), right = bow(w / 2 - r, h - r, r, Math.PI / 2, Math.PI, n)
  return [[-w / 2, 0], ...left, ...(w / 2 - r < 1e-6 ? right.slice(1) : right), [w / 2, 0]]
}
/** A round opening of radius r, cut flat at y = 0 so that one can step through; h is its full height. */
export function moon(r: number, h: number, n = 80): Flat {
  const a = Math.asin((r - h) / r)
  return bow(0, h - r, r, a, Math.PI - a, n)
}
/** A round window about its own middle. */
export const disc = (r: number, n = 72): Flat => bow(0, 0, r, 0, Math.PI * 2, n).slice(1)
/** An upright window with round ends. */
export const pill = (w: number, y0: number, y1: number, n = 16): Flat => [...bow(0, y1 - w / 2, w / 2, 0, Math.PI, n), ...bow(0, y0 + w / 2, w / 2, Math.PI, Math.PI * 2, n)]
/** An upright rectangle on y = 0 with round corners. */
export const rounded = (w: number, h: number, r: number, n = 10): Flat => [
  ...bow(-w / 2 + r, r, r, -Math.PI / 2, 0, n), ...bow(-w / 2 + r, h - r, r, 0, Math.PI / 2, n),
  ...bow(w / 2 - r, h - r, r, Math.PI / 2, Math.PI, n), ...bow(w / 2 - r, r, r, Math.PI, Math.PI * 1.5, n),
]
export const moved = (p: Flat, x: number, y: number): Flat => p.map(([a, b]) => [a + x, b + y])

/** The same outline, larger by `by` on every side. Points run clockwise. */
export function grown(p: Flat, by: number, standing = false): Flat {
  return p.map(([x, y], i) => {
    const [ax, ay] = p[(i + p.length - 1) % p.length], [bx, by_] = p[(i + 1) % p.length]
    const a = new THREE.Vector2(x - ax, y - ay).normalize(), b = new THREE.Vector2(bx - x, by_ - y).normalize()
    const na = new THREE.Vector2(-a.y, a.x), nb = new THREE.Vector2(-b.y, b.x)
    const m = na.clone().add(nb).multiplyScalar(by / (1 + na.dot(nb)))
    return [x + m.x, standing && y === 0 ? 0 : y + m.y]
  })
}

/** A flat wall in the plane z = 0. A doorway is cut from its lower edge, a hole from anywhere else. */
export function wall(s: Sketch, x0: number, x1: number, h: number, cuts: { door?: Flat; hole?: Flat } = {}, weight: Weight = 'edge') {
  const door = cuts.door ? [...cuts.door] : []
  const shape = new THREE.Shape([[x0, 0], ...door, [x1, 0], [x1, h], [x0, h]].map(([x, y]) => new THREE.Vector2(x, y)))
  if (cuts.hole) shape.holes.push(new THREE.Path(cuts.hole.map(([x, y]) => new THREE.Vector2(x, y))))
  s.solid(new THREE.ShapeGeometry(shape), { silent: true, open: true })
  // only its outer edges; an opening is drawn by its frame
  const from: P = [x0, 0, 0], to: P = [x1, 0, 0], up: P[] = [[x1, h, 0], [x0, h, 0]]
  if (door.length) { s.line([[...door[door.length - 1], 0], to, ...up, from, [...door[0], 0]], weight) } else s.line([from, to, ...up], weight, true)
}

/** The same outline with a point at least every `step` metres, so that it can be bent. */
export const dense = (p: Flat, step = 0.2): Flat => p.flatMap(([x, y], i) => {
  if (!i) return [[x, y]] as Flat
  const [a, b] = p[i - 1], n = Math.max(1, Math.ceil(Math.hypot(x - a, y - b) / step))
  return Array.from({ length: n }, (_, k): [number, number] => [a + ((x - a) * (k + 1)) / n, b + ((y - b) * (k + 1)) / n])
})
/**
 * Rolls what `fn` draws in the plane z = 0 onto a cylinder of radius r that touches it at x = 0.
 * With r above 0 the wall comes towards the viewer, below 0 it bends around them.
 */
export const rolled = (s: Sketch, r: number, fn: () => void) => s.bent((v) => { const a = v.x / r, d = r + v.z; v.set(Math.sin(a) * d, v.y, Math.cos(a) * d - r) }, fn)

/** A wall made of upright strips, to be drawn inside `rolled`. The door stands on its lower edge. */
export function bentWall(s: Sketch, x0: number, x1: number, h: number, door: Flat, weight: Weight = 'edge', step = 0.2) {
  const last = door.length - 1, from = door[0][0], to = door[last][0]
  const foot: Flat = [...dense([[x0, 0], [from, 0]], step), ...dense(door, step), ...dense([[to, 0], [x1, 0]], step)]
  for (let i = 0; i + 1 < foot.length; i++) {
    const [a, b] = foot[i], [c, d] = foot[i + 1]
    if (c - a > 1e-6) s.sheet((u, v) => { const y = b + (d - b) * u; return V(a + (c - a) * u, y + (h - y) * v, 0) }, 1, 1, { silent: true })
  }
  s.line(at(dense([[from, 0], [x0, 0], [x0, h], [x1, h], [x1, 0], [to, 0]]), 0), weight)
}

/** A wall that is only passed on the way: wide panels and a strip of light at its foot. */
export function bareWall(s: Sketch, x0: number, x1: number, h: number) {
  wall(s, x0, x1, h)
  const n = Math.round((x1 - x0) / 2.6)
  for (let i = 1; i < n; i++) { const x = x0 + ((x1 - x0) * i) / n; s.line([[x, 0, 0.005], [x, h, 0.005]], 'detail') }
  s.line([[x0, h * 0.68, 0.005], [x1, h * 0.68, 0.005]], 'hair')
  strip(s, [x0 + 0.3, 0.16, 0.01], [x1 - 0.3, 0.16, 0.01], [0, 0.045, 0])
}

/** The points where an outline really turns; along a curve it only bends a little from point to point. */
const corners = (p: Flat) => p.filter(([x, y], i) => {
  const [ax, ay] = p[(i + p.length - 1) % p.length], [bx, by] = p[(i + 1) % p.length]
  const turn = Math.atan2(by - y, bx - x) - Math.atan2(y - ay, x - ax)
  return Math.cos(turn) < 0.95
})

const at = (p: Flat, z: number) => p.map(([x, y]) => V(x, y, z))
/** Skins rows of outlines without drawing the edges between them. */
function skin(s: Sketch, rows: THREE.Vector3[][], closed: boolean) {
  for (let i = 0; i + 1 < rows.length; i++) for (let j = 0; j < rows[i].length - (closed ? 0 : 1); j++) {
    const n = (j + 1) % rows[i].length
    s.sheet((u, v) => rows[i][j].clone().lerp(rows[i][n], u).lerp(rows[i + 1][j].clone().lerp(rows[i + 1][n], u), v), 1, 1, { silent: true })
  }
}

/** The raised frame around an opening, and the sides of the opening through the thickness of the wall. */
export function frame(s: Sketch, p: Flat, deep: number, { wide = 0.26, out = 0.16, standing = true } = {}) {
  const g = (by: number) => grown(p, by, standing)
  const rows = [at(g(wide), 0), at(g(wide - 0.07), out), at(g(0.05), out), at(p, out - 0.05), at(p, -deep)]
  skin(s, rows, !standing)
  for (const [i, w] of [[1, 'contour'], [4, 'edge']] as const) s.line(rows[i], w, !standing)
  // edges that run into the depth
  for (const [x, y] of corners(p)) s.line([[x, y, out - 0.05], [x, y, -deep]], 'detail')
  const a = at(g(wide * 0.5 - 0.02), out + 0.004), b = at(g(wide * 0.5 + 0.02), out + 0.004)
  for (let j = 0; j < p.length - (standing ? 1 : 0); j++) {
    const n = (j + 1) % p.length
    s.sheet((u, v) => a[j].clone().lerp(a[n], u).lerp(b[j].clone().lerp(b[n], u), v), 4, 1, 'ember')
  }
}

/** An opening onto the cosmos: a frame with glass at its far side. */
export function porthole(s: Sketch, p: Flat, deep = 0.3) {
  frame(s, p, deep, { standing: false, wide: 0.24 })
  const g = new THREE.ShapeGeometry(new THREE.Shape(p.map(([x, y]) => new THREE.Vector2(x, y))))
  s.pane('glass', g.translate(0, 0, -deep + 0.01))
}

export const inside = (p: Flat, x: number, y: number) => {
  let odd = false
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [ax, ay] = p[i], [bx, by] = p[j]
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) odd = !odd
  }
  return odd
}

/** Joints in a floor or ceiling, so that its depth can be read. */
export function joints(s: Sketch, x0: number, x1: number, z0: number, z1: number, step: number, within?: Flat) {
  const y = 0.004
  const cut = (a: THREE.Vector3, b: THREE.Vector3) => {
    const n = Math.max(1, Math.round(a.distanceTo(b) / (within ? 0.05 : 2)))
    const row = Array.from({ length: n + 1 }, (_, i) => a.clone().lerp(b, i / n))
    if (!within) return void s.line(row, 'hair')
    const on = row.filter((q) => inside(within, q.x, q.z))
    if (on.length > 1) s.line([on[0], on[on.length - 1]], 'hair')
  }
  const nx = Math.round((x1 - x0) / step), nz = Math.round((z1 - z0) / step)
  for (let i = 1; i < nx; i++) { const x = x0 + ((x1 - x0) * i) / nx; cut(V(x, y, z0), V(x, y, z1)) }
  for (let i = 1; i < nz; i++) { const z = z0 + ((z1 - z0) * i) / nz; cut(V(x0, y, z), V(x1, y, z)) }
}

/** A flat floor or ceiling. */
export function plate(s: Sketch, x0: number, x1: number, z0: number, z1: number, y: number) {
  const p = (a: number, b: number) => new THREE.Vector2(a, -b)
  const shape = new THREE.Shape([p(x0, z0), p(x1, z0), p(x1, z1), p(x0, z1)])
  s.solid(new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2).translate(0, y, 0), { silent: true, open: true })
}

/** A strip of ember light between two points on a floor or wall. */
export function strip(s: Sketch, a: P, b: P, up: P) {
  const A = V(...a), B = V(...b), U = V(...up)
  s.sheet((u, v) => A.clone().lerp(B, u).addScaledVector(U, v), Math.max(2, Math.round(A.distanceTo(B) / 0.8)), 1, 'ember')
}

/** A thin band of light that follows an outline in the plane z; `by` is how far outside the outline it lies. */
export function lightLoop(s: Sketch, p: Flat, by: number, wide: number, z: number) {
  const a = at(grown(p, by), z), b = at(grown(p, by + wide), z)
  for (let i = 0; i < a.length; i++) {
    const j = (i + 1) % a.length
    s.sheet((u, v) => a[i].clone().lerp(a[j], u).lerp(b[i].clone().lerp(b[j], u), v), Math.max(1, Math.round(a[i].distanceTo(a[j]) / 0.8)), 1, 'ember')
  }
}
/** Draws `fn` lying flat: its x to the right, its y away from the viewer, its z up. */
export const flat = (s: Sketch, y: number, fn: () => void) => s.at([0, y, 0], fn, [-Math.PI / 2, 0, 0])

/** A slab with this outline as seen from above; y of the outline runs to the back. */
export function slab(s: Sketch, p: Flat, y0: number, y1: number, weight?: Weight) {
  s.solid(new THREE.ExtrudeGeometry(new THREE.Shape(p.map(([x, y]) => new THREE.Vector2(x, y))), { depth: y1 - y0, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, y0, 0), { weight, silent: !weight })
}
/** A band along an arc with round ends, as seen from above. Angles are measured from the viewer's side, to the right. */
export function arcBand(r0: number, r1: number, from: number, to: number, n = 48): Flat {
  const r = (r0 + r1) / 2, h = (r1 - r0) / 2, p: Flat = []
  const dot = (a: number, d: number, e: number) => p.push([Math.sin(a) * d + Math.cos(a) * e, -(Math.cos(a) * d - Math.sin(a) * e)])
  for (let i = 0; i <= n; i++) dot(from + ((to - from) * i) / n, r1, 0)
  for (let i = 1; i < 14; i++) { const q = (Math.PI * i) / 14; dot(to, r + Math.cos(q) * h, Math.sin(q) * h) }
  for (let i = n; i >= 0; i--) dot(from + ((to - from) * i) / n, r0, 0)
  for (let i = 13; i > 0; i--) { const q = (Math.PI * i) / 14; dot(from, r + Math.cos(q) * h, -Math.sin(q) * h) }
  return p.reverse()
}

/** A large wall panel with round corners and a line of light along its edge. */
export function lightPanel(s: Sketch, w: number, h: number, r: number, deep = 0.1, broken = false) {
  const p = rounded(w, h, r)
  s.solid(new THREE.ExtrudeGeometry(new THREE.Shape(p.map(([x, y]) => new THREE.Vector2(x, y))), { depth: deep, bevelEnabled: false }).translate(0, 0, -deep), { silent: true })
  s.line(at(p, 0.004), 'contour', true)
  if (!broken) return void lightLoop(s, p, -0.15, 0.035, 0.006)
  // the same line in dashes
  const inner = grown(p, -0.15), outer = grown(p, -0.115), long = [0]
  for (let i = 0; i < p.length; i++) { const [ax, ay] = inner[i], [bx, by] = inner[(i + 1) % p.length]; long.push(long[i] + Math.hypot(bx - ax, by - ay)) }
  const on = (row: Flat, d: number) => { let i = 0; while (i < p.length - 1 && long[i + 1] < d) i++; const [ax, ay] = row[i], [bx, by] = row[(i + 1) % p.length], k = (d - long[i]) / (long[i + 1] - long[i] || 1); return V(ax + (bx - ax) * k, ay + (by - ay) * k, 0.006) }
  const all = long[p.length], n = Math.round(all / 0.34)
  for (let i = 0; i < n; i++) s.sheet((u, v) => { const d = ((i + u * 0.6) / n) * all; return on(inner, d).lerp(on(outer, d), v) }, 4, 1, 'ember')
}

/** A flat ring of light hanging under the ceiling: a slab with this outline, light along its lower edge. */
export function canopy(s: Sketch, p: Flat, y: number, thick = 0.14) {
  slab(s, p, y, y + thick, 'contour')
  flat(s, y - 0.006, () => { lightLoop(s, p, -0.26, 0.05, 0) })
}

/** A lamp on a rod. Its beam is a cone in `CONES` of the room. */
export function lamp(s: Sketch, x: number, y: number, z: number, top: number, r = 0.34) {
  s.at([x, y, z], () => {
    s.lathe([[r, 0], [r, 0.07], [r * 0.42, 0.26], [r * 0.2, 0.34], [0.001, 0.34]], { weight: 'contour', open: true, sides: 40, crease: 24 })
    s.line([[0, 0.34, 0], [0, top - y, 0]], 'edge')
    s.pane('ember', new THREE.CircleGeometry(r * 0.72, 32).rotateX(Math.PI / 2).translate(0, 0.03, 0))
  })
}

// ------------------------------------------------------------------ boards and frames

/** A flat panel with two cut corners, standing on y = 0 with its face at z = 0. The same shape as the cards and buttons. */
export function outline(w: number, h: number, cut: number, inset = 0): [number, number][] {
  const a = w / 2 - inset, b = inset, t = h - inset, c = Math.max(0.001, cut - inset * 0.59)
  return [[-a + c, t], [-a, t - c], [-a, b], [a - c, b], [a, b + c], [a, t]]
}
export function panel(s: Sketch, w: number, h: number, cut: number, deep = 0.09, weight: Weight = 'contour') {
  s.loft([0, -deep].map((z) => outline(w, h, cut).map(([x, y]) => V(x, y, z))), { weight, crease: 12 })
}
export function outlineAt(s: Sketch, points: [number, number][], z: number, weight: Weight, closed = true) {
  s.line(points.map(([x, y]) => [x, y, z] as P), weight, closed)
}

export type Slot = { x: number; y: number; z: number; turn: number; w: number; h: number; cut: number }
/** An upright display frame. A quiet emblem fills it until there is a picture. */
export function display(s: Sketch, o: Slot) {
  s.at([o.x, o.y, o.z], () => {
    panel(s, o.w, o.h, o.cut, 0.004)
    outlineAt(s, outline(o.w, o.h, o.cut, 0.07), 0.004, 'detail')
    const r = Math.min(o.w, o.h) * 0.26
    s.at([0, o.h / 2, 0.006], () => {
      s.at([0, 0, 0], () => { s.ring(r, 0, 'detail', 0, Math.PI * 2, 48); s.ring(r * 0.62, 0, 'hair', 0.5, 2.6, 48) }, [Math.PI / 2, 0, 0])
    })
  }, [0, o.turn, 0])
}

/** The left wall of a room with the doorway to the lobby in it: light around the opening, and a sill. */
export function doorWall(s: Sketch, x: number, z: number, back: number, front: number, high: number, shape: Flat, thick: number) {
  const mid = (back + front) / 2, long = (front - back) / 2
  s.at([x, 0, mid], () => {
    wall(s, -long, long, high, { door: moved(shape, mid - z, 0) })
    s.at([mid - z, 0, 0], () => {
      frame(s, shape, 0.02, { wide: 0.24, out: 0.12 })
      const w = shape[shape.length - 1][0]
      s.solid(new THREE.PlaneGeometry(w * 2, thick + 0.02).rotateX(-Math.PI / 2).translate(0, 0.001, -thick / 2), { silent: true, open: true })
    })
  }, [0, Math.PI / 2, 0])
}

/** What appears in a doorway under the mouse: its outline a little inside the opening, filled with slanted lines `step` apart. `roll` is for a doorway in a round wall. */
export function doorMark(shape: Flat, step: number, roll?: number) {
  const s = new Sketch()
  if (roll) rolled(s, roll, () => hatch(s, shape, step))
  else hatch(s, shape, step)
  return { lines: s.build().lines, high: Math.max(...shape.map((q) => q[1])) - 0.26 }
}
function hatch(s: Sketch, shape: Flat, step: number) {
  const p = grown(dense([...shape, shape[0]]).slice(0, -1), -0.26)
  s.line(p.map(([x, y]) => [x, y, 0] as P), 'contour', true)
  const c = p.map(([x, y]) => x - y), k = step * Math.SQRT2
  for (let d = Math.min(...c) + k; d < Math.max(...c); d += k) {
    // where the line x - y = d crosses the outline
    const cuts = p.flatMap(([ax, ay], i) => {
      const [bx, by] = p[(i + 1) % p.length], a = ax - ay - d, b = bx - by - d
      return a > 0 === b > 0 ? [] : [ay + ((by - ay) * a) / (a - b)]
    }).sort((a, b) => a - b)
    for (let i = 0; i + 1 < cuts.length; i += 2) if (cuts[i + 1] - cuts[i] > 0.05) s.line(at(dense([[d + cuts[i], cuts[i]], [d + cuts[i + 1], cuts[i + 1]]], 0.4), 0), 'detail')
  }
}
