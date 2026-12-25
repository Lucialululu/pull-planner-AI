import * as THREE from 'three'
import { Sketch } from '../lines/Sketch'
import { joints, lamp, outline, outlineAt, panel, plate, strip, wall } from './parts'

/** Where the two boards stand in the news room; also used for what the mouse can hit. */
export const BOARD = { w: 5.4, h: 2.55, y: 0.5, z: -8 }
export const BOARDS = [{ x: -3.55, turn: 0.12, text: 'OFFICIAL' }, { x: 2.55, turn: -0.12, text: 'LEAKS' }] as const
const X0 = -7.6, X1 = 6.6, Z = -9, H = 3.6, IN = -0.52

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
const noise = (n: number) => { const v = Math.sin(n * 91.7) * 4375.5; return v - Math.floor(v) }

/** One notice: a headline and a few lines of text, as lines. */
function notice(s: Sketch, x: number, y: number, w: number, h: number, seed: number, lit = false) {
  outlineAt(s, outline(w, h, 0.1).map(([a, b]) => [x + w / 2 + a, y + b]), 0.02, 'detail')
  const left = x + 0.12
  const full = w - 0.24
  s.line([[left, y + h - 0.2, 0.02], [left + full * (0.55 + noise(seed) * 0.3), y + h - 0.2, 0.02]], 'edge')
  for (let i = 0; y + h - 0.34 - i * 0.1 > y + 0.1; i++) s.line([[left, y + h - 0.34 - i * 0.1, 0.02], [left + full * (0.7 + noise(seed + i * 3.1) * 0.3), y + h - 0.34 - i * 0.1, 0.02]], 'hair')
  if (lit) s.sheet((u, v) => new THREE.Vector3(x + u * 0.05, y + v * (h - 0.1), 0.022), 1, 4, 'ember')
}

/** A camera on three legs, turned to the boards. */
function camera(s: Sketch) {
  s.at([0, 1.42, 0], () => {
    s.box(0.34, 0.36, 0.62, { weight: 'contour' })
    s.bar([0, 0, -0.31], [0, 0, -0.62], 0.12, { weight: 'edge', sides: 24 })
    s.at([0, 0.03, -0.74], () => s.box(0.34, 0.28, 0.2, { weight: 'edge' }))
    s.at([-0.24, 0.12, 0.2], () => s.box(0.1, 0.2, 0.26, { weight: 'edge' }))
    s.bar([0.1, -0.1, 0.3], [0.22, -0.26, 0.78], 0.018, { weight: 'edge', sides: 8 })
  })
  s.bar([0, 0.86, 0], [0, 1.24, 0], 0.06, { weight: 'edge' })
  s.around(3, () => s.bar([0, 0.94, 0], [0, 0, 0.62], 0.026, { weight: 'edge', sides: 8 }), 0.5)
}

/** The desk of the news room: a wide arc with a light under its top. */
function desk(s: Sketch) {
  const arc = (r: number, y: number) => Array.from({ length: 21 }, (_, i) => { const a = -0.62 + (1.24 * i) / 20; return V(Math.sin(a) * r, y, Math.cos(a) * r) })
  const body = [arc(3.35, 0), arc(3.5, 0.78), arc(3.0, 0.78), arc(3.0, 0)], top = [arc(3.62, 0.86), arc(3.62, 0.93), arc(2.86, 0.93), arc(2.86, 0.86)]
  for (const rows of [body, top]) s.loft(rows[0].map((_, i) => rows.map((r) => r[i])), { weight: rows === top ? 'contour' : 'edge', crease: 16 })
  const a = arc(3.52, 0.81), b = arc(3.52, 0.845)
  for (let i = 1; i < 19; i++) s.sheet((u, v) => a[i].clone().lerp(a[i + 1], u).lerp(b[i].clone().lerp(b[i + 1], u), v), 1, 1, 'ember')
}

/** The news room: a board for what is announced and a board for what is only said. */
export function buildNews() {
  const s = new Sketch()
  plate(s, X0, X1, Z, 0, 0)
  joints(s, X0, X1, Z, 0, 1.4)
  plate(s, X0, X1, Z, 0, H)
  s.at([0, 0, Z], () => {
    wall(s, X0, X1, H)
    for (let x = X0 + 1.42; x < X1 - 0.5; x += 1.42) s.line([[x, 0, 0.005], [x, H, 0.005]], 'hair')
    strip(s, [X0 + 0.3, 0.16, 0.01], [X1 - 0.3, 0.16, 0.01], [0, 0.045, 0])
  })
  for (const [x, turn] of [[X0, Math.PI / 2], [X1, -Math.PI / 2]] as const) s.at([x, 0, (Z + IN) / 2], () => {
    wall(s, (Z - IN) / 2, (IN - Z) / 2, H)
    for (let i = 0; i < 4; i++) s.at([-3.3 + i * 2.2, 0.5, 0], () => { panel(s, 1.8, 2.5, 0.2, 0.01, 'edge'); for (let k = 1; k < 9; k++) s.line([[-0.7, k * 0.28, 0.012], [0.7, k * 0.28, 0.012]], 'hair') })
  }, [0, turn, 0])
  // beams under the ceiling, and rails that carry the lamps
  for (let z = -1.2; z > Z; z -= 1.9) s.at([(X0 + X1) / 2, H - 0.13, z], () => s.box(X1 - X0, 0.26, 0.2, { weight: 'edge' }))
  s.at([-0.5, H - 0.42, -5.95], () => s.box(12.4, 0.07, 0.07, { weight: 'edge' }))
  for (const x of [-5.3, -3.5, -1.7, 0.8, 2.6, 4.4]) s.at([x, H - 0.62, -5.95], () => s.at([0, 0, 0], () => lamp(s, 0, -0.1, 0, 0.3, 0.17), [-0.75, 0, 0]))

  BOARDS.forEach(({ x, turn }, side) => s.at([x, 0, BOARD.z], () => {
    const { w, h } = BOARD
    s.at([0, BOARD.y / 2, -0.12], () => s.box(w - 1.2, BOARD.y, 0.34, { weight: 'edge' }))
    s.at([0, BOARD.y, 0], () => {
      panel(s, w, h, 0.32, 0.14)
      const left = -w / 2 + 0.3
      if (side === 0) {
        outlineAt(s, outline(w, h, 0.32, 0.1), 0.006, 'detail')
        // in order: one large, then a tidy grid
        notice(s, left, 0.3, 1.9, 1.42, 1, true)
        for (let i = 0; i < 6; i++) notice(s, left + 2.08 + (i % 3) * 0.97, i < 3 ? 1.08 : 0.3, 0.84, 0.64, 2 + i)
      } else {
        // the inner line is broken, and the slips hang as they came in
        const edge = outline(w, h, 0.32, 0.1)
        edge.forEach(([ax, ay], i) => {
          const [bx, by] = edge[(i + 1) % edge.length]
          const n = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / 0.18))
          for (let k = 0; k < n; k++) s.line([[ax + ((bx - ax) * (k + 0.2)) / n, ay + ((by - ay) * (k + 0.2)) / n, 0.006], [ax + ((bx - ax) * (k + 0.75)) / n, ay + ((by - ay) * (k + 0.75)) / n, 0.006]], 'detail')
        })
        for (const [nx, ny, nw, nh, r, seed] of [[-1.72, 0.98, 1.2, 0.94, 0.06, 11], [-0.3, 0.86, 1.06, 0.76, -0.08, 12], [1.02, 1.0, 1.14, 0.9, 0.05, 13], [2.04, 1.62, 0.66, 0.5, -0.1, 14], [2.0, 0.7, 0.7, 0.56, 0.09, 15]]) {
          s.at([nx, ny, 0], () => notice(s, -nw / 2, -nh / 2, nw, nh, seed), [0, 0, r])
        }
      }
    })
  }, [0, turn, 0]))
  s.at([-0.5, 0, -7.6], () => desk(s), [0, 0, 0], [1, 0.84, 1])
  s.at([-2.9, 0, -1.6], () => camera(s), [0, 0.12, 0])
  return s.build()
}
