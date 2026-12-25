import * as THREE from 'three'
import type { Sketch, Weight } from '../lines/Sketch'

type P = [number, number, number]
/** Points of a flat outline, x and y. */
export type Flat = [number, number][]
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)

// ------------------------------------------------------------------ walls and openings

/** The outline of a doorway standing on y = 0, with cut upper corners. Runs from the lower left around the top. */
export const hatch = (w: number, h: number, cut: number): Flat => [[-w / 2, 0], [-w / 2, h - cut], [-w / 2 + cut, h], [w / 2 - cut, h], [w / 2, h - cut], [w / 2, 0]]
/** An opening with four cut corners around its own middle. */
export const eight = (w: number, h: number, cut: number): Flat => [[-w / 2, -h / 2 + cut], [-w / 2, h / 2 - cut], [-w / 2 + cut, h / 2], [w / 2 - cut, h / 2], [w / 2, h / 2 - cut], [w / 2, -h / 2 + cut], [w / 2 - cut, -h / 2], [-w / 2 + cut, -h / 2]]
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
  s.solid(new THREE.ShapeGeometry(shape), { weight, open: true })
}

const at = (p: Flat, z: number) => p.map(([x, y]) => V(x, y, z))
/** Skins rows of outlines without drawing the edges between them. */
function skin(s: Sketch, rows: THREE.Vector3[][], closed: boolean) {
  for (let i = 0; i + 1 < rows.length; i++) for (let j = 0; j < rows[i].length - (closed ? 0 : 1); j++) {
    const n = (j + 1) % rows[i].length
    s.sheet((u, v) => rows[i][j].clone().lerp(rows[i][n], u).lerp(rows[i + 1][j].clone().lerp(rows[i + 1][n], u), v), 1, 1, { silent: true })
  }
}

/** The raised frame around an opening, and the sides of the opening through the thickness of the wall. */
export function frame(s: Sketch, p: Flat, deep: number, { wide = 0.26, out = 0.16, standing = true, light = true } = {}) {
  const g = (by: number) => grown(p, by, standing)
  const rows = [at(g(wide), 0), at(g(wide - 0.07), out), at(g(0.05), out), at(p, out - 0.05), at(p, -deep)]
  skin(s, rows, !standing)
  for (const [i, w] of [[1, 'contour'], [2, 'detail'], [4, 'edge']] as const) s.line(rows[i], w, !standing)
  // edges that run into the depth
  p.forEach((_, j) => s.line([rows[3][j], rows[4][j]], 'detail'))
  if (light) {
    const a = at(g(wide * 0.5 - 0.02), out + 0.004), b = at(g(wide * 0.5 + 0.02), out + 0.004)
    for (let j = 0; j < p.length - (standing ? 1 : 0); j++) {
      const n = (j + 1) % p.length
      s.sheet((u, v) => a[j].clone().lerp(a[n], u).lerp(b[j].clone().lerp(b[n], u), v), 4, 1, 'ember')
    }
  }
}

/** An opening onto the cosmos: a frame with glass at its far side. */
export function porthole(s: Sketch, p: Flat, deep = 0.3) {
  frame(s, p, deep, { standing: false, wide: 0.24 })
  const g = new THREE.ShapeGeometry(new THREE.Shape(p.map(([x, y]) => new THREE.Vector2(x, y))))
  s.pane('glass', g.translate(0, 0, -deep + 0.01))
}

const inside = (p: Flat, x: number, y: number) => {
  let odd = false
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [ax, ay] = p[i], [bx, by] = p[j]
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) odd = !odd
  }
  return odd
}

/** Joints in a floor or ceiling, so that its depth can be read. */
export function joints(s: Sketch, x0: number, x1: number, z0: number, z1: number, step: number, y = 0.004, weight: Weight = 'hair', within?: Flat) {
  const cut = (a: THREE.Vector3, b: THREE.Vector3) => { 
    const n = Math.max(1, Math.round(a.distanceTo(b) / (within ? 0.4 : 2)))
    // joined into runs, so that a line stops where the floor does
    let run: THREE.Vector3[] = []
    for (let i = 0; i <= n; i++) {
      const p = a.clone().lerp(b, i / n)
      if (!within || inside(within, p.x, p.z)) run.push(p)
      if (run.length > 1 && (i === n || !within || !inside(within, p.x, p.z) || run.length > 5)) { s.line(run, weight); run = i === n ? [] : [run[run.length - 1]] }
      if (within && !inside(within, p.x, p.z)) run = []
    }
  }
  const nx = Math.round((x1 - x0) / step), nz = Math.round((z1 - z0) / step)
  for (let i = 1; i < nx; i++) { const x = x0 + ((x1 - x0) * i) / nx; cut(V(x, y, z0), V(x, y, z1)) }
  for (let i = 1; i < nz; i++) { const z = z0 + ((z1 - z0) * i) / nz; cut(V(x0, y, z), V(x1, y, z)) }
}

/** A flat floor or ceiling. */
export function plate(s: Sketch, x0: number, x1: number, z0: number, z1: number, y: number, hole?: [number, number, number, number]) {
  const p = (a: number, b: number) => new THREE.Vector2(a, -b)
  const shape = new THREE.Shape([p(x0, z0), p(x1, z0), p(x1, z1), p(x0, z1)])
  if (hole) { const [a, b, c, d] = hole; shape.holes.push(new THREE.Path([p(a, c), p(b, c), p(b, d), p(a, d)])) }
  s.solid(new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2).translate(0, y, 0), { silent: true, open: true })
}

/** A strip of ember light between two points on a floor or wall. */
export function strip(s: Sketch, a: P, b: P, up: P) {
  const A = V(...a), B = V(...b), U = V(...up)
  s.sheet((u, v) => A.clone().lerp(B, u).addScaledVector(U, v), Math.max(2, Math.round(A.distanceTo(B) / 0.8)), 1, 'ember')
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
    panel(s, o.w, o.h, o.cut)
    outlineAt(s, outline(o.w, o.h, o.cut, 0.07), 0.004, 'detail')
    const r = Math.min(o.w, o.h) * 0.26
    s.at([0, o.h / 2, 0.006], () => {
      s.at([0, 0, 0], () => { s.ring(r, 0, 'detail', 0, Math.PI * 2, 48); s.ring(r * 0.62, 0, 'hair', 0.5, 2.6, 48) }, [Math.PI / 2, 0, 0])
    })
  }, [0, o.turn, 0])
}

/** The door back to the lobby: `EXIT.w` by `EXIT.h`, closed, with light in its seam. Its wall needs an opening of the same shape. */
export const EXIT = { w: 1.5, h: 2.3, cut: 0.34 }
export const exitShape = (x = 0) => moved(hatch(EXIT.w, EXIT.h, EXIT.cut), x, 0)
export function exitDoor(s: Sketch) {
  const deep = 0.42, { w, h, cut } = EXIT
  frame(s, hatch(w, h, cut), deep, { wide: 0.22, out: 0.13 })
  s.solid(new THREE.ShapeGeometry(new THREE.Shape(hatch(w, h, cut).map(([x, y]) => new THREE.Vector2(x, y)))).translate(0, 0, -deep), { silent: true, open: true })
  s.solid(new THREE.PlaneGeometry(w, deep).rotateX(-Math.PI / 2).translate(0, 0.002, -deep / 2), { silent: true, open: true })
  // two leaves with a panel each, and the lit seam between them
  for (const k of [-1, 1]) {
    s.line([[k * 0.05, 0.02, -deep + 0.01], [k * 0.05, h - 0.02, -deep + 0.01]], 'edge')
    s.line(([[0.17, 0.22], [0.17, h - 0.34], [0.44, h - 0.34], [0.58, h - 0.48], [0.58, 0.22]] as Flat).map(([x, y]) => V(x * k, y, -deep + 0.01)), 'detail', true)
  }
  s.sheet((u, v) => V(-0.018 + u * 0.036, 0.05 + v * (h - 0.1), -deep + 0.012), 1, 8, 'ember')
}
