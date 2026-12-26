import * as THREE from 'three'
import { Sketch } from '../lines/Sketch'
import { DARK, FRAME, SHELL, WALL } from '../retro/tones'

type P = [number, number, number]
/** Points of a flat outline, x and y. */
export type Flat = [number, number][]
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
export const shapeOf = (p: Flat) => new THREE.Shape(p.map(([x, y]) => new THREE.Vector2(x, y)))

// ------------------------------------------------------------------ outlines

/** Points on part of a circle; `from` and `to` in radians, counted clockwise from the left. */
const bow = (x: number, y: number, r: number, from: number, to: number, n: number): Flat =>
  Array.from({ length: n + 1 }, (_, i) => { const a = from + ((to - from) * i) / n; return [x - Math.cos(a) * r, y + Math.sin(a) * r] })
/** A doorway standing on y = 0 whose upper corners are quarter circles; with r = w / 2 it is a full arch. */
export function archway(w: number, h: number, r: number, n: number): Flat {
  const left = bow(-w / 2 + r, h - r, r, 0, Math.PI / 2, n), right = bow(w / 2 - r, h - r, r, Math.PI / 2, Math.PI, n)
  return [[-w / 2, 0], ...left, ...(w / 2 - r < 1e-6 ? right.slice(1) : right), [w / 2, 0]]
}
/** A round opening of radius r, cut flat at y = 0 so that one can step through; h is its full height. */
export function moon(r: number, h: number, n: number): Flat {
  const a = Math.asin((r - h) / r)
  return bow(0, h - r, r, a, Math.PI - a, n)
}
/** A round window about its own middle. */
export const disc = (r: number, n: number): Flat => bow(0, 0, r, 0, Math.PI * 2, n).slice(1)
/** An upright window with round ends. */
export const pill = (w: number, y0: number, y1: number, n: number): Flat => [...bow(0, y1 - w / 2, w / 2, 0, Math.PI, n), ...bow(0, y0 + w / 2, w / 2, Math.PI, Math.PI * 2, n)]
/** An upright rectangle on y = 0 with round corners. */
export const rounded = (w: number, h: number, r: number, n = 3): Flat => [
  ...bow(-w / 2 + r, r, r, -Math.PI / 2, 0, n), ...bow(-w / 2 + r, h - r, r, 0, Math.PI / 2, n),
  ...bow(w / 2 - r, h - r, r, Math.PI / 2, Math.PI, n), ...bow(w / 2 - r, r, r, Math.PI, Math.PI * 1.5, n),
]
/** An upright rectangle on y = 0 with two cut corners, the same shape as the cards and buttons. Points run clockwise. */
export function outline(w: number, h: number, cut: number, inset = 0): Flat {
  const a = w / 2 - inset, b = inset, t = h - inset, c = Math.max(0.001, cut - inset * 0.59)
  return [[a, t], [a, b + c], [a - c, b], [-a, b], [-a, t - c], [-a + c, t]]
}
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
/** The same outline with a point at least every `step` metres, so that it can be bent. */
export const dense = (p: Flat, step: number): Flat => p.flatMap(([x, y], i) => {
  if (!i) return [[x, y]] as Flat
  const [a, b] = p[i - 1], n = Math.max(1, Math.ceil(Math.hypot(x - a, y - b) / step))
  return Array.from({ length: n }, (_, k): [number, number] => [a + ((x - a) * (k + 1)) / n, b + ((y - b) * (k + 1)) / n])
})
/** A band along an arc with round ends, as seen from above. Angles are measured from the viewer's side, to the right. */
export function arcBand(r0: number, r1: number, from: number, to: number, n: number, ends = 4): Flat {
  const r = (r0 + r1) / 2, h = (r1 - r0) / 2, p: Flat = []
  const dot = (a: number, d: number, e: number) => p.push([Math.sin(a) * d + Math.cos(a) * e, -(Math.cos(a) * d - Math.sin(a) * e)])
  for (let i = 0; i <= n; i++) dot(from + ((to - from) * i) / n, r1, 0)
  for (let i = 1; i < ends; i++) { const q = (Math.PI * i) / ends; dot(to, r + Math.cos(q) * h, Math.sin(q) * h) }
  for (let i = n; i >= 0; i--) dot(from + ((to - from) * i) / n, r0, 0)
  for (let i = ends - 1; i > 0; i--) { const q = (Math.PI * i) / ends; dot(from, r + Math.cos(q) * h, -Math.sin(q) * h) }
  return p.reverse()
}

// ------------------------------------------------------------------ walls and openings

/** A flat wall in the plane z = 0. A doorway is cut from its lower edge, a hole from anywhere else. */
export function wall(s: Sketch, x0: number, x1: number, h: number, cuts: { door?: Flat; hole?: Flat } = {}) {
  const shape = shapeOf([[x0, 0], ...(cuts.door ?? []), [x1, 0], [x1, h], [x0, h]])
  if (cuts.hole) shape.holes.push(new THREE.Path(cuts.hole.map(([x, y]) => new THREE.Vector2(x, y))))
  s.solid(new THREE.ShapeGeometry(shape))
}

/**
 * Rolls what `fn` draws in the plane z = 0 onto a cylinder of radius r that touches it at x = 0.
 * With r above 0 the wall comes towards the viewer, below 0 it bends around them.
 */
export const rolled = (s: Sketch, r: number, fn: () => void) => s.bent((v) => { const a = v.x / r, d = r + v.z; v.set(Math.sin(a) * d, v.y, Math.cos(a) * d - r) }, fn)

/** A wall made of upright strips, to be drawn inside `rolled`. The door stands on its lower edge. */
export function bentWall(s: Sketch, x0: number, x1: number, h: number, door: Flat, step = 1) {
  const from = door[0][0], to = door[door.length - 1][0]
  const foot: Flat = [...dense([[x0, 0], [from, 0]], step), ...dense(door, step), ...dense([[to, 0], [x1, 0]], step)]
  for (let i = 0; i + 1 < foot.length; i++) {
    const [a, b] = foot[i], [c, d] = foot[i + 1]
    if (c - a > 1e-6) s.sheet((u, v) => { const y = b + (d - b) * u; return V(a + (c - a) * u, y + (h - y) * v, 0) }, 1, 1)
  }
}

const at = (p: Flat, z: number) => p.map(([x, y]) => V(x, y, z))

/** The raised frame around an opening, with light set into it, and the sides of the opening through the thickness of the wall. */
export function frame(s: Sketch, p: Flat, deep: number, { wide = 0.26, out = 0.16, standing = true } = {}) {
  const g = (by: number) => grown(p, by, standing), n = p.length - (standing ? 1 : 0)
  const band = (a: THREE.Vector3[], b: THREE.Vector3[], pane?: string) => {
    for (let j = 0; j < n; j++) { const k = (j + 1) % p.length; s.sheet((u, v) => a[j].clone().lerp(a[k], u).lerp(b[j].clone().lerp(b[k], u), v), pane ? 4 : 1, 1, pane) }
  }
  const rows = [at(g(wide), 0), at(g(wide - 0.07), out), at(g(0.05), out), at(p, out - 0.05), at(p, -deep)]
  for (let i = 0; i + 1 < rows.length; i++) band(rows[i], rows[i + 1])
  band(at(g(wide * 0.5 - 0.02), out + 0.004), at(g(wide * 0.5 + 0.02), out + 0.004), 'ember')
}

/** An opening onto the cosmos: a frame with glass at its far side. */
export function porthole(s: Sketch, p: Flat, deep: number) {
  frame(s, p, deep, { standing: false, wide: 0.24 })
  s.pane('glass', new THREE.ShapeGeometry(shapeOf(p)).translate(0, 0, -deep + 0.01))
}

/** The left wall of a room with the doorway to the lobby in it: light around the opening, and a sill. */
export function doorWall(s: Sketch, x: number, z: number, back: number, front: number, high: number, shape: Flat, thick: number, hex: string) {
  const mid = (back + front) / 2, long = (front - back) / 2
  s.at([x, 0, mid], () => {
    s.paint('panel', hex, () => wall(s, -long, long, high, { door: moved(shape, mid - z, 0) }))
    s.at([mid - z, 0, 0], () => {
      s.paint('metal', FRAME, () => frame(s, shape, 0.02, { wide: 0.3, out: 0.18 }))
      const w = shape[shape.length - 1][0]
      s.paint('metal', DARK, () => s.solid(new THREE.PlaneGeometry(w * 2, thick + 0.02).rotateX(-Math.PI / 2).translate(0, 0.001, -thick / 2)))
    })
  }, [0, Math.PI / 2, 0])
}

/** A flat floor or ceiling. */
export function plate(s: Sketch, x0: number, x1: number, z0: number, z1: number, y: number) {
  s.solid(new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, y, (z0 + z1) / 2))
}

// ------------------------------------------------------------------ light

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
export function slab(s: Sketch, p: Flat, y0: number, y1: number) {
  s.solid(new THREE.ExtrudeGeometry(shapeOf(p), { depth: y1 - y0, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, y0, 0))
}
/** A flat ring of light hanging under the ceiling: a slab with this outline, light along its lower edge. */
export function canopy(s: Sketch, p: Flat, y: number, hex = SHELL) {
  s.paint('plain', hex, () => slab(s, p, y, y + 0.16))
  s.paint('ribs', WALL, () => slab(s, grown(p, -0.42), y - 0.03, y + 0.02))
  flat(s, y - 0.012, () => lightLoop(s, p, -0.32, 0.08, 0))
}

// ------------------------------------------------------------------ boards and screens

/** Where a picture or a screen hangs: the middle of its lower edge, where it faces, how far it hangs askew, and its size. */
export type Slot = { x: number; y: number; z: number; turn: number; roll?: number; w: number; h: number; cut: number }
/** An upright board on y = 0 whose sunken face lies at z = 0; a line of light runs around it. */
export function board(s: Sketch, w: number, h: number, cut: number, { body = SHELL, face = DARK, skin = 'plain' as 'plain' | 'cork', rim = 0.14, lit = true } = {}) {
  s.paint('plain', body, () => {
    const ring = shapeOf(outline(w + rim * 2, h + rim * 2, cut + rim * 0.59, 0).map(([x, y]) => [x, y - rim]))
    ring.holes.push(new THREE.Path(outline(w, h, cut).map(([x, y]) => new THREE.Vector2(x, y))))
    s.solid(new THREE.ExtrudeGeometry(ring, { depth: 0.24, bevelEnabled: false }).translate(0, 0, -0.16))
  })
  s.paint(skin, face, () => s.solid(new THREE.ShapeGeometry(shapeOf(outline(w, h, cut)))))
  if (lit) lightLoop(s, outline(w, h, cut), 0.035, 0.06, 0.09)
}
/** The case of one screen, drawn in place; what it shows is drawn sharply by others. */
export function screenCase(s: Sketch, o: Slot, hex: string) {
  s.at([o.x, o.y, o.z], () => {
    s.paint('plain', hex, () => s.solid(new THREE.ExtrudeGeometry(shapeOf(outline(o.w, o.h, o.cut)), { depth: 0.07, bevelEnabled: false }).translate(0, 0, -0.07)))
    s.paint('light', '#0c0808', () => s.solid(new THREE.ShapeGeometry(shapeOf(outline(o.w, o.h, o.cut, 0.05))).translate(0, 0, 0.004)))
  }, [0, o.turn, o.roll ?? 0])
}

// ------------------------------------------------------------------ doorways under the mouse

/** What appears in a doorway under the mouse: its outline a little inside the opening, filled with slanted lines `step` apart. `roll` is for a doorway in a round wall. */
export function doorMark(shape: Flat, step: number, roll?: number) {
  const s = new Sketch()
  if (roll) rolled(s, roll, () => hatch(s, shape, step))
  else hatch(s, shape, step)
  return { lines: s.build().lines, high: Math.max(...shape.map((q) => q[1])) - 0.26 }
}
function hatch(s: Sketch, shape: Flat, step: number) {
  const p = grown(dense([...shape, shape[0]], 0.2).slice(0, -1), -0.26)
  s.line(at(p, 0), 'contour', true)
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
