import * as THREE from 'three'
import { Sketch } from '../lines/Sketch'
import { bareWall, bentWall, canopy, dense, frame, joints, lightPanel, outlineAt, rolled, rounded, strip, wall, type Flat } from './parts'
import { DRUM, GATES, LEFT_DOOR, THICK } from './rooms'

/** Where the two boards stand in the news room; also used for what the mouse can hit. */
export const BOARD = { w: 4.6, h: 2.5, y: 0.55, z: -8.7 }
export const BOARDS = [{ x: -1.5, turn: 0.1, text: 'OFFICIAL' }, { x: 3.6, turn: -0.1, text: 'LEAKS' }] as const
const { x: X0, z: DOOR } = LEFT_DOOR.news, X1 = 8.2, Z = -9.8, FRONT = 0, H = 3.7
/** The wall to the lobby is round, seen from its hollow side. How far it reaches to both sides, as angles, and where it ends. */
const R = DRUM.r - THICK, TO_BACK = Math.asin((DOOR - Z) / R), TO_FRONT = Math.asin((FRONT - DOOR) / R)
const arcAt = (a: number): [number, number] => [X0 + R - Math.cos(a) * R, DOOR - Math.sin(a) * R]
const FLOOR: Flat = [...Array.from({ length: 41 }, (_, i) => arcAt(-TO_FRONT + ((TO_FRONT + TO_BACK) * i) / 40)), [X1, Z], [X1, FRONT]]
const FROM = arcAt(TO_BACK)[0], FROM_FRONT = arcAt(-TO_FRONT)[0]

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
const noise = (n: number) => { const v = Math.sin(n * 91.7) * 4375.5; return v - Math.floor(v) }

/** One notice: a headline and a few lines of text, as lines. */
function notice(s: Sketch, x: number, y: number, w: number, h: number, seed: number, lit = false) {
  outlineAt(s, rounded(w, h, 0.1, 5).map(([a, b]) => [x + w / 2 + a, y + b]), 0.02, 'detail')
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
  const ground = new THREE.ShapeGeometry(new THREE.Shape(FLOOR.map(([x, z]) => new THREE.Vector2(x, -z)))).rotateX(-Math.PI / 2)
  s.solid(ground, { silent: true, open: true })
  s.solid(ground.clone().translate(0, H, 0), { silent: true, open: true })
  joints(s, X0, X1, Z, FRONT, 1.4, FLOOR)
  s.at([0, 0, Z], () => {
    wall(s, FROM, X1, H)
    strip(s, [FROM + 0.3, 0.16, 0.01], [X1 - 0.3, 0.16, 0.01], [0, 0.045, 0])
  })
  s.at([0, 0, FRONT], () => bareWall(s, -X1, -FROM_FRONT, H), [0, Math.PI, 0])
  s.at([X0, 0, DOOR], () => rolled(s, -R, () => {
    // the same doorway; on this side of the wall the circle is smaller
    const door = GATES.news.shape.map(([x, y]): [number, number] => [(x * R) / DRUM.r, y])
    bentWall(s, -TO_FRONT * R, TO_BACK * R, H, door)
    frame(s, dense(door), 0.02, { wide: 0.24, out: 0.12 })
  }), [0, Math.PI / 2, 0])
  // opposite the doorway: what the lobby sees of this room
  s.at([X1, 0, (Z + FRONT) / 2], () => {
    const long = (FRONT - Z) / 2
    wall(s, -long, long, H)
    // it faces the doorway, so this is the first thing one sees of the news
    for (const [i, x] of [-2.5, 1.9].entries()) s.at([x, 0.6, 0.16], () => {
      lightPanel(s, 4, 2.6, 0.42, 0.14)
      notice(s, -1.65, 1.02, 3.3, 1.2, 21 + i, true)
      for (let k = 0; k < 3; k++) notice(s, -1.65 + k * 1.13, 0.32, 1.04, 0.58, 24 + i * 3 + k)
    })
    strip(s, [-long + 0.3, 0.2, 0.01], [long - 0.3, 0.2, 0.01], [0, 0.045, 0])
  }, [0, -Math.PI / 2, 0])
  // a long canopy of light in front of the boards
  s.at([1.2, 0, -5], () => canopy(s, rounded(8.4, 2.2, 1.1, 16), H - 0.26))

  BOARDS.forEach(({ x, turn }, side) => s.at([x, 0, BOARD.z], () => {
    const { w, h } = BOARD
    // the foot ends behind the board, so the two edges do not run side by side
    s.at([0, BOARD.y / 2 + 0.1, -0.23], () => s.box(w - 1, BOARD.y + 0.2, 0.32, { weight: 'edge' }))
    s.at([0, BOARD.y, 0], () => {
      lightPanel(s, w, h, 0.42, 0.14, side === 1)
      const left = -w / 2 + 0.4
      if (side === 0) {
        // in order: one large, then a tidy grid
        notice(s, left, 0.3, 1.66, 1.36, 1, true)
        for (let i = 0; i < 4; i++) notice(s, left + 1.82 + (i % 2) * 1.01, i < 2 ? 1.05 : 0.3, 0.97 - 0.02, 0.61, 2 + i)
      } else {
        // the slips hang as they came in
        for (const [nx, ny, nw, nh, r, seed] of [[-1.3, 0.94, 1.12, 0.92, 0.06, 11], [0.06, 0.84, 1.04, 0.76, -0.07, 12], [1.42, 1.5, 0.92, 0.7, 0.07, 13], [1.46, 0.62, 0.8, 0.56, -0.09, 14]]) {
          s.at([nx, ny, 0], () => notice(s, -nw / 2, -nh / 2, nw, nh, seed), [0, 0, r])
        }
      }
    })
  }, [0, turn, 0]))
  // light in the floor on both sides of the way in
  for (const k of [-1, 1]) strip(s, [X0 + 0.9, 0.006, DOOR + k * 2.2], [X0 + 3.4, 0.006, DOOR + k * 1.9], [0, 0, 0.04])
  s.at([5.9, 0, -6.7], () => desk(s), [0, -0.42, 0], [0.72, 0.84, 0.72])
  s.at([6.8, 0, -3.6], () => camera(s), [0, 0.9, 0])
  return s.build()
}
