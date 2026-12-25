import * as THREE from 'three'
import { CENTRES, ROOMS, WALL_WIDTH } from '../../state/rooms'
import type { Sketch, Weight } from '../lines/Sketch'

export type ZY = [number, number]
type P = [number, number, number]
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)

/**
 * The parts every room shares: one long section of the hull, cut open towards
 * us. x runs along the ship, the outer wall is at -z, the floor is y = 0.
 */
export const BAY = { front: 3.3, height: 5.15 }
/** Floor and ceiling reach past the last walls, so the corners read as steps and never as almost-touching lines. */
const LAP = 0.5
export const HULL = { from: -ROOMS[0].half - LAP, to: CENTRES[3] + ROOMS[3].half + LAP }

const SILL: ZY = [-3.42, 1.0]
/** The outer wall above the sill, leaning in over the room. */
const WALL: ZY[] = [SILL, [-3.62, 2.9], [-2.45, 4.62], [-0.45, 5.06]]
/** Height of the ceiling at a depth. */
const top = (z: number) => 5.06 + ((z + 0.45) / 2.35) * (BAY.height - 5.06) - 0.004

/** Points along the ship, close enough together that a long line can fade towards its ends. */
const steps = (x0: number, x1: number) => { const n = Math.max(1, Math.round((x1 - x0) / 2.5)); return Array.from({ length: n + 1 }, (_, i) => x0 + ((x1 - x0) * i) / n) }

/** Extrudes a cross-section along the ship. */
function along(s: Sketch, section: ZY[], x0: number, x1: number, weight: Weight = 'contour') {
  s.loft(steps(x0, x1).map((x) => section.map(([z, y]) => V(x, y, z))), { weight, crease: 12 })
}

/** A frame that follows the outer wall from the sill to the ceiling. */
function rib(s: Sketch, x: number, half: number, deep: number, weight: Weight) {
  const inward = WALL.map((_, i) => {
    const a = WALL[Math.max(0, i - 1)], b = WALL[Math.min(WALL.length - 1, i + 1)]
    const d = new THREE.Vector2(b[0] - a[0], b[1] - a[1]).normalize()
    return new THREE.Vector2(d.y, -d.x)
  })
  s.loft(WALL.map(([z, y], i) => {
    const n = inward[i]
    const at = (dx: number, k: number) => V(x + dx, y + n.y * k, z + n.x * k)
    return [at(-half, -0.05), at(half, -0.05), at(half, deep * 0.55), at(half * 0.45, deep), at(-half * 0.45, deep), at(-half, deep * 0.55)]
  }), { weight, crease: 20 })
}

/** A hatch with a raised sill, clear of the floor on all sides. */
const HATCH: ZY[] = [[-1.4, 0.5], [-1.7, 0.84], [-1.7, 2.2], [-1.35, 2.66], [-0.25, 2.66], [0.1, 2.2], [0.1, 0.84], [-0.2, 0.5]]

/** Floor, ceiling and the walls between the rooms, for the whole ship. */
export function hull(s: Sketch) {
  const { front: F, height: T } = BAY
  const { from, to } = HULL
  along(s, [[F, 0], [-2.7, 0], [-2.85, -0.34], [F - 0.12, -0.34], [F, -0.22]], from, to)
  along(s, [[-0.45, 5.06], [1.9, T], [1.9, T + 0.22], [1.77, T + 0.34], [-0.45, T + 0.26]], from, to)
  for (const [y, z] of [[0, F], [T, 1.9]]) s.line(steps(from, to).map((x) => [x, y, z] as P), 'section')

  const shape = new THREE.Shape([[2.1, 0], [-2.7, 0], [-3.42, 0.72], ...WALL, [0.95, top(0.95)]].map(([z, y]) => new THREE.Vector2(z, y)))
  shape.holes.push(new THREE.Path(HATCH.map(([z, y]) => new THREE.Vector2(z, y))))
  const wall = new THREE.ExtrudeGeometry(shape, { depth: WALL_WIDTH, bevelEnabled: false })
  // the shape is drawn in the zy plane and pushed along x
  const put = (x: number, side: 1 | -1) => s.with(new THREE.Matrix4().makeBasis(V(0, 0, 1), V(0, 1, 0), V(side, 0, 0)).setPosition(x, 0, 0), () => s.solid(wall, { weight: 'contour' }))
  put(-ROOMS[0].half, -1)
  ROOMS.forEach((r, i) => {
    put(CENTRES[i] + r.half, 1)
    for (const side of [-1, 1]) {
      const x = CENTRES[i] + side * r.half
      // where the walls meet the ceiling, so no edge just stops in the air
      s.line([V(x, top(-0.45), -0.45), V(x, top(0.95), 0.95)], 'contour')
      // a band of light around the hatch, on the side of this room
      const grow = (k: number) => HATCH.map(([z, y]) => V(x - side * 0.012, 1.58 + (y - 1.58) * (1 + (k - 1) * 0.62), -0.8 + (z + 0.8) * k))
      loopBand(s, grow(1.3), grow(1.36))
    }
  })
  for (const x of [-ROOMS[0].half - WALL_WIDTH, ...ROOMS.map((r, i) => CENTRES[i] + r.half)]) s.line([V(x, top(0.95), 0.95), V(x + WALL_WIDTH, top(0.95), 0.95)], 'contour')
}

/** A closed strip of ember light between two outlines. */
export function loopBand(s: Sketch, a: THREE.Vector3[], b: THREE.Vector3[]) {
  for (let i = 0; i < a.length; i++) {
    const n = (i + 1) % a.length
    s.sheet((u, v) => a[i].clone().lerp(a[n], u).lerp(b[i].clone().lerp(b[n], u), v), 2, 1, 'ember')
  }
}

/** What belongs to one room alone, built around its own middle: the outer wall and the light strips. */
export function shell(s: Sketch, o: { half: number; /** what fills the outer wall */ wall: 'glass' | 'solid'; /** where frames stand */ ribs?: number[]; /** where the light strip along the floor stops, [from, to] pairs */ strips?: [number, number][] }) {
  const H = o.half
  const { front: F, height: T } = BAY
  along(s, [[-2.7, 0], [-3.42, 0.72], [-3.42, 1.0], [-3.9, 1.0], [-3.8, 0.6], [-2.85, -0.34]], -H - 0.12, H + 0.12, 'edge')
  for (let i = 0; i + 1 < WALL.length; i++) {
    const [z0, y0] = WALL[i], [z1, y1] = WALL[i + 1]
    s.sheet((u, v) => V(-H + 2 * H * u, y0 + (y1 - y0) * v, z0 + (z1 - z0) * v), 4, 1, o.wall === 'glass' ? 'glass' : { weight: 'edge' })
  }
  for (const x of [-H, H]) s.line(WALL.map(([z, y]) => V(x, y, z)), 'edge')
  for (const x of o.ribs ?? []) {
    rib(s, x, 0.1, 0.26, 'contour')
    s.line([[x, 0.004, -2.7], [x, 0.004, F]], 'hair')
  }
  for (const [a, b] of o.strips ?? [[-H + 0.3, H - 0.3]]) s.sheet((u, v) => V(a + (b - a) * u, 0.25 + v * 0.05, -2.95 - v * 0.05 + 0.012), 24, 1, 'ember')
  s.sheet((u, v) => V(-H + 0.3 + (2 * H - 0.6) * u, T - 0.012 - (0.5 - v * 0.05) * 0.09, 0.45 + v * 0.05), 24, 1, 'ember')
}

/** The way to a page: an eight-sided gate that hovers in front of the outer wall, with the cosmos behind it. */
export const GATE = { half: 1.0, low: 0.66, high: 3.5, z: -2.25 }
export function gate(s: Sketch, x: number) {
  const { half: w, low, high, z } = GATE
  const mid = (low + high) / 2
  const ring = (grow: number, depth: number) => {
    const a = w + grow, h = (high - low) / 2 + grow, c = 0.42 + grow * 0.41
    return ([[-a + c, -h], [a - c, -h], [a, -h + c], [a, h - c], [a - c, h], [-a + c, h], [-a, h - c], [-a, -h + c]] as [number, number][]).map(([px, py]) => V(x + px, mid + py, depth))
  }
  // a deep frame: outer skin, slanted lip, inner skin
  const loops = [ring(0.1, -3.7), ring(0.36, z - 0.16), ring(0.24, z), ring(0.07, z), ring(0, z - 0.1), ring(0, -3.1)]
  for (let i = 0; i + 1 < loops.length; i++) {
    for (let j = 0; j < 8; j++) {
      const n = (j + 1) % 8
      const [a, b, c, d] = [loops[i][j], loops[i][n], loops[i + 1][j], loops[i + 1][n]]
      s.sheet((u, v) => a.clone().lerp(b, u).lerp(c.clone().lerp(d, u), v), 1, 1, { silent: true })
    }
  }
  s.line(loops[1], 'contour', true).line(loops[2], 'edge', true).line(loops[3], 'edge', true).line(loops[5], 'detail', true)
  // the slanted edges that connect the outlines
  for (let j = 0; j < 8; j++) s.line([loops[1][j], loops[2][j]], 'detail')
  loopBand(s, ring(0.135, z + 0.008), ring(0.175, z + 0.008))
  const g = new THREE.ShapeGeometry(new THREE.Shape(ring(0, 0).map((p) => new THREE.Vector2(p.x, p.y))))
  s.pane('glass', g.translate(0, 0, -3.08))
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

/** Letters made of straight strokes, on a grid of 1 by 1. */
const GLYPHS: Record<string, [number, number][][]> = {
  O: [[[0.2, 0], [0, 0.2], [0, 0.8], [0.2, 1], [0.8, 1], [1, 0.8], [1, 0.2], [0.8, 0], [0.2, 0]]],
  F: [[[0, 0], [0, 1], [1, 1]], [[0, 0.52], [0.8, 0.52]]],
  I: [[[0.5, 0], [0.5, 1]]],
  C: [[[1, 1], [0.2, 1], [0, 0.8], [0, 0.2], [0.2, 0], [1, 0]]],
  A: [[[0, 0], [0, 0.72], [0.28, 1], [0.72, 1], [1, 0.72], [1, 0]], [[0, 0.42], [1, 0.42]]],
  L: [[[0, 1], [0, 0], [1, 0]]],
  E: [[[1, 1], [0, 1], [0, 0], [1, 0]], [[0, 0.52], [0.8, 0.52]]],
  K: [[[0, 0], [0, 1]], [[1, 1], [0.3, 0.52], [1, 0]], [[0, 0.52], [0.3, 0.52]]],
  S: [[[1, 1], [0.2, 1], [0, 0.82], [0, 0.7], [0.2, 0.52], [0.8, 0.52], [1, 0.34], [1, 0.18], [0.8, 0], [0, 0]]],
}
export function letters(s: Sketch, text: string, x: number, y: number, z: number, size: number, weight: Weight = 'edge') {
  for (const ch of text) {
    const w = ch === 'I' ? 0.3 : 0.74
    for (const stroke of GLYPHS[ch]) s.line(stroke.map(([a, b]) => [x + (ch === 'I' ? 0.5 * w : a * w) * size, y + b * size, z] as P), weight)
    x += (w + 0.34) * size
  }
}
