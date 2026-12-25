import * as THREE from 'three'
import type { Sketch, Weight } from '../lines/Sketch'

type P = [number, number, number]
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)

/** A closed strip of ember light between two outlines. */
export function loopBand(s: Sketch, a: THREE.Vector3[], b: THREE.Vector3[]) {
  for (let i = 0; i < a.length; i++) {
    const n = (i + 1) % a.length
    s.sheet((u, v) => a[i].clone().lerp(a[n], u).lerp(b[i].clone().lerp(b[n], u), v), 2, 1, 'ember')
  }
}

/** An eight-sided porthole in a frame that reaches into the wall, with the cosmos behind it. */
export const PORTHOLE = { half: 1.0, low: 0.66, high: 3.5, z: -2.25 }
export function porthole(s: Sketch, x: number) {
  const { half: w, low, high, z } = PORTHOLE
  const mid = (low + high) / 2
  const ring = (grow: number, depth: number) => {
    const a = w + grow, h = (high - low) / 2 + grow, c = 0.42 + grow * 0.41
    return ([[-a + c, -h], [a - c, -h], [a, -h + c], [a, h - c], [a - c, h], [-a + c, h], [-a, h - c], [-a, -h + c]] as [number, number][]).map(([px, py]) => V(x + px, mid + py, depth))
  }
  // a deep frame: outer skin, slanted lip, inner skin
  const loops = [ring(0.1, -3.7), ring(0.36, z - 0.16), ring(0.24, z), ring(0.07, z), ring(0, z - 0.1), ring(0, z - 0.24)]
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
  s.pane('glass', g.translate(0, 0, z - 0.22))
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
