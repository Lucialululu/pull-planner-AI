import * as THREE from 'three'
import { Sketch } from '../lines/Sketch'
import { drone, printout, type Mover } from '../retro/movers'
import { blades, bush, crate, dice, mug, palm, pot, rug, runner, vine } from '../retro/props'
import { board, bentWall, canopy, dense, frame, rolled, rounded, shapeOf, strip, wall, type Flat } from './parts'
import { bundle, cable, deskLamp, lowTable, paper, pin, printer, scattered, shelf, tapes, thread, type Paper } from '../retro/things'
import { BRICK, CREAM, DARK, FRAME, MUSTARD, PALE, PINE, PLUM, SAND, SHELL, TAN, TEAL, TRIM, WINE } from '../retro/tones'
import { DRUM, GATES, LEFT_DOOR, THICK } from './rooms'

const HULL = '#665246', GROUND = '#5d4a42'
/** Where the two boards stand in the news room; also used for what the mouse can hit. */
export const BOARD = { w: 4.6, h: 2.5, y: 0.55, z: -8.7 }
export const BOARDS = [{ x: -1.72, turn: 0.1, text: 'OFFICIAL' }, { x: 3.78, turn: -0.1, text: 'LEAKS' }] as const
const { x: X0, z: DOOR } = LEFT_DOOR.news, X1 = 8.2, Z = -9.8, FRONT = 0, H = 3.7
/** The wall to the lobby is round, seen from its hollow side. How far it reaches to both sides, as angles, and where it ends. */
const R = DRUM.r - THICK, TO_BACK = Math.asin((DOOR - Z) / R), TO_FRONT = Math.asin((FRONT - DOOR) / R)
const arcAt = (a: number): [number, number] => [X0 + R - Math.cos(a) * R, DOOR - Math.sin(a) * R]
const FLOOR: Flat = [...Array.from({ length: 21 }, (_, i) => arcAt(-TO_FRONT + ((TO_FRONT + TO_BACK) * i) / 20)), [X1, Z], [X1, FRONT]]
const FROM = arcAt(TO_BACK)[0], FROM_FRONT = arcAt(-TO_FRONT)[0]
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)

/** The desk of the news room: a wide arc with a light under its top. Its middle is the origin. */
const DESK = { at: [5.9, 0, -6.7] as [number, number, number], turn: -0.42, r: 2.33, y: 0.78 }
const onDesk = (a: number, by = 0): [number, number, number] => [Math.sin(a) * (DESK.r + by), DESK.y, Math.cos(a) * (DESK.r + by)]
function desk(s: Sketch) {
  const arc = (r: number, y: number) => Array.from({ length: 10 }, (_, i) => { const a = -0.62 + (1.24 * i) / 9; return V(Math.sin(a) * r, y, Math.cos(a) * r) })
  const loft = (rows: THREE.Vector3[][]) => s.loft(rows[0].map((_, i) => rows.map((r) => r[i])))
  s.paint('ribs', TRIM, () => loft([arc(2.42, 0), arc(2.52, 0.66), arc(2.16, 0.66), arc(2.16, 0)]))
  s.paint('plain', PALE, () => loft([arc(2.62, 0.69), arc(2.62, DESK.y), arc(2.05, DESK.y), arc(2.05, 0.69)]))
  const a = arc(2.63, 0.7), b = arc(2.63, 0.75)
  for (let i = 0; i < 9; i++) s.sheet((u, v) => a[i].clone().lerp(a[i + 1], u).lerp(b[i].clone().lerp(b[i + 1], u), v), 1, 1, 'ember')
  s.at(onDesk(-0.36), () => printer(s, [0, 0, 0], -0.2))
  mug(s, onDesk(-0.05, 0.1), TEAL)
  mug(s, onDesk(0.05, -0.06), '#c4532c')
  s.at(onDesk(0.2), () => bundle(s, [0, 0, 0], 0.7, 0.2))
  s.at(onDesk(0.48), () => deskLamp(s, [0, 0, 0], -1.3))
  // what did not find a place on the board
  s.at(onDesk(0.02, 0.27), () => s.at([0, -0.28, 0.03], () => paper(s, 0.34, 0.42, 'text', 71), [0, 0, 0.09]))
  s.at(onDesk(0.24, 0.27), () => s.at([0, -0.24, 0.03], () => paper(s, 0.24, 0.24, 'note', 72, MUSTARD), [0, 0.2, -0.14]))
}

/** What is announced: a display on which everything has its place. */
function official(s: Sketch) {
  const left = -BOARD.w / 2 + 0.4, card = (x: number, y: number, w: number, h: number, kind: Paper, seed: number) => s.at([x + w / 2, y + h / 2, 0.03], () => paper(s, w, h, kind, seed, '#40333a', true))
  card(left, 0.3, 1.66, 1.36, 'planet', 4)
  for (let i = 0; i < 4; i++) card(left + 1.82 + (i % 2) * 1.01, i < 2 ? 1.05 : 0.3, 0.95, 0.61, i === 1 ? 'plot' : i === 2 ? 'hills' : 'text', 12 + i)
  // it is not all the same: a line of light under the newest one, and three small lamps
  s.pane('ember', new THREE.PlaneGeometry(1.66, 0.05).translate(left + 0.83, 0.2, 0.05))
  s.paint('light', TEAL, () => { for (let i = 0; i < 3; i++) s.solid(new THREE.PlaneGeometry(0.08, 0.08).translate(1.5 + i * 0.16, 2.12, 0.03)) })
}

/** What is only said: papers as they came in, pinned over each other, and threads between those that belong together. */
function leaks(s: Sketch) {
  const list: [x: number, y: number, w: number, h: number, turn: number, kind: Paper, hex?: string][] = [
    [-1.4, 0.98, 0.95, 1.1, 0.05, 'text'], [-0.72, 1.2, 0.72, 0.6, -0.09, 'planet', PALE], [-0.48, 0.5, 0.4, 0.4, 0.16, 'note', MUSTARD],
    [0.68, 1.76, 0.84, 0.66, 0.06, 'hills', PALE], [0.52, 0.74, 0.82, 0.86, -0.06, 'text', TAN], [1.66, 1.7, 0.76, 0.94, -0.09, 'text'],
    [1.72, 0.92, 0.8, 0.66, 0.12, 'planet', PALE], [1.16, 1.22, 0.36, 0.36, -0.15, 'ask', '#9cc0b4'], [2.3, 0.42, 0.42, 0.52, -0.2, 'note', CREAM],
  ]
  list.forEach(([x, y, w, h, turn, kind, hex], i) => s.at([x, y, i > 7 ? 0.14 : 0.04 + i * 0.012], () => { paper(s, w, h, kind, 30 + i, hex); pin(s, 0, h / 2 - 0.05, 0.05, i % 3 === 2 ? MUSTARD : undefined) }, [0.02, 0, turn]))
  const at = (i: number): [number, number] => { const [x, y, , h, turn] = list[i], up = h / 2 - 0.05; return [x - Math.sin(turn) * up, y + Math.cos(turn) * up] }
  thread(s, [at(0), at(1), at(4), at(3), at(5), at(6), at(4)], 0.21)
  // somebody was sure about this one
  s.paint('light', '#c8321f', () => s.at([1.72, 0.9, 0.2], () => s.solid(new THREE.RingGeometry(0.25, 0.295, 12)), [0, 0, 0], [1.15, 0.9, 1]))
}

/** The news room: a tidy display for what is announced and a crowded board for what is only said. */
export function buildNews() {
  const s = new Sketch()
  const ground = new THREE.ShapeGeometry(shapeOf(FLOOR.map(([x, z]) => [x, -z]))).rotateX(-Math.PI / 2)
  s.paint('tile', GROUND, () => s.solid(ground))
  s.paint('ceiling', DARK, () => s.solid(ground.clone().translate(0, H, 0)))
  s.at([0, 0, Z], () => {
    s.paint('panel', HULL, () => wall(s, FROM, X1, H))
    strip(s, [FROM + 0.3, 0.16, 0.01], [X1 - 0.3, 0.16, 0.01], [0, 0.06, 0])
    // the two boards stand in front of pillars
    for (const x of [1.03, 6.75]) s.at([x, H / 2, 0.1], () => s.paint('ribs', TRIM, () => s.box(0.5, H, 0.24)))
  })
  s.at([0, 0, FRONT], () => s.paint('panel', HULL, () => wall(s, -X1, -FROM_FRONT, H)), [0, Math.PI, 0])
  s.at([X0, 0, DOOR], () => rolled(s, -R, () => {
    // the same doorway; on this side of the wall the circle is smaller
    const door = dense(GATES.news.shape, 1).map(([x, y]): [number, number] => [(x * R) / DRUM.r, y])
    s.paint('panel', HULL, () => bentWall(s, -TO_FRONT * R, TO_BACK * R, H, door))
    s.paint('metal', FRAME, () => frame(s, door, 0.02, { wide: 0.3, out: 0.18 }))
  }), [0, Math.PI / 2, 0])

  // opposite the doorway: what the lobby sees of this room
  s.at([X1, 0, (Z + FRONT) / 2], () => {
    const long = (FRONT - Z) / 2
    s.paint('panel', HULL, () => wall(s, -long, long, H))
    strip(s, [-long + 0.3, 0.2, 0.01], [long - 0.3, 0.2, 0.01], [0, 0.06, 0])
    // a map of some world on a wide display, with the places that made the news
    s.at([-0.7, 0.75, 0.2], () => {
      board(s, 4, 2.3, 0.42)
      const d = dice(77), land = (i: number, j: number) => Math.sin(i * 0.42 + 1) * Math.cos(j * 0.8 + i * 0.13) + 0.55 * Math.sin(i * 0.9 - j * 0.6) > 0.12
      for (let i = 0; i < 20; i++) for (let j = 0; j < 10; j++) if (land(i, j)) s.paint('light', d() > 0.75 ? '#5d9a90' : '#3f7069', () => s.solid(new THREE.PlaneGeometry(0.13, 0.13).translate(-1.62 + i * 0.17, 0.4 + j * 0.17, 0.02)))
      for (const [x, y] of [[-0.94, 1.42], [0.42, 0.74], [1.27, 1.59]]) s.pane('ember', new THREE.RingGeometry(0.09, 0.15, 4).translate(x, y, 0.05))
    })
    s.at([-3.75, 1.5, 0], () => shelf(s, 1.5, 5))
    s.at([3.2, 1.7, 0], () => shelf(s, 1.8, 9))
    crate(s, [-3.9, 0, 0.5], [0.8, 0.6, 0.6], 0.2, '#8a6248')
    crate(s, [2.6, 0, 0.6], [0.9, 0.7, 0.7], -0.2, '#4f706b')
    crate(s, [2.7, 0.7, 0.55], [0.6, 0.45, 0.5], 0.3, '#8a6248')
    s.at([3.9, 0, 0.7], () => { pot(s, 0.36, 0.5, SHELL, 7); s.at([0, 0.42, 0], () => blades(s, 1.4, 53)) })
  }, [0, -Math.PI / 2, 0])

  // a long canopy of light in front of the boards, with green that has grown over its edge
  s.at([1.2, 0, -5], () => canopy(s, rounded(8.4, 2.2, 1.1), H - 0.28))
  for (const [x, long] of [[-0.95, 0.75], [-0.7, 0.45], [3.9, 0.45], [4.25, 0.9], [4.5, 0.6]]) s.at([x, H - 0.1, -4.98], () => vine(s, long, Math.round(x * 10) + 60))

  BOARDS.forEach(({ x, turn }, side) => s.at([x, 0, BOARD.z], () => {
    const { w, h, y } = BOARD
    s.paint('ribs', TRIM, () => s.at([side ? 0.2 : -0.1, y / 2, -0.23], () => s.box(w - 1.2, y, 0.32)))
    s.at([0, y, 0], () => {
      if (side) { board(s, w, h, 0.42, { body: TRIM, skin: 'cork', face: '#9c6b45', lit: false }); leaks(s) } else { board(s, w, h, 0.42, { face: '#231a1f' }); official(s) }
    })
  }, [0, turn, 0]))
  // the threads go on over the edge of the board to a photo on the pillar
  s.at([6.75, 1.75, Z + 0.25], () => { paper(s, 0.44, 0.54, 'hills', 91, PALE); pin(s, 0, 0.2, 0.05) }, [0, 0, 0.12])

  // carpets, a low table, and papers that fell down
  s.at([X0 + 2.2, 0, DOOR], () => runner(s, 2.3, 3, BRICK, SAND), [0, Math.PI / 2, 0])
  s.at([1, 0, -5.2], () => rug(s, [[2.2, SAND], [2.02, PINE], [1.6, CREAM], [1.48, WINE], [0.8, TEAL]], 14))
  s.at([3.1, 0.02, -3.7], () => runner(s, 1.3, 2.2, PLUM, TAN), [0, 0.95, 0])
  s.at([0.8, 0, -5.4], () => {
    lowTable(s, 0.6, 0.42)
    s.at([-0.2, 0.42, -0.16], () => { pot(s, 0.13, 0.17, TAN, 6); s.at([0, 0.13, 0], () => bush(s, 0.4, 44, 7)) })
    mug(s, [0.3, 0.42, 0.16], '#c4532c')
    scattered(s, [[0.12, -0.2, 0.5, 'text'], [-0.05, 0.22, -0.3, 'hills']], 0.44)
  })
  scattered(s, [[2.4, -7.5, 0.4, 'text'], [3.3, -7.2, -0.7, 'planet'], [3.62, -7.42, 0.2, 'text'], [4.4, -7.9, 1.2, 'note'], [2.5, -6.2, -1.1, 'text'], [-0.9, -6.9, 0.8, 'text']])
  bundle(s, [-3, 0, -8], 0.25, 0.4)
  bundle(s, [-2.2, 0, -7.75], -0.4, 0.2)
  bundle(s, [1.05, 0, -8.35], 0.1, 0.5)
  tapes(s, [1.05, 0.5, -8.35], 2, 7)

  // green in the corners
  s.at([-4.35, 0, -7.95], () => { pot(s, 0.42, 0.55, SHELL); s.at([0, 0.47, 0], () => { blades(s, 1.55, 51, 11); bush(s, 0.7, 52, 6) }) })
  s.at([7.45, 0, -9.1], () => { pot(s, 0.44, 0.6, '#7a5344', 7); s.at([0, 0.52, 0], () => { palm(s, 1.75, 57, 8, 1.05); bush(s, 0.6, 58, 5) }) })
  s.at(DESK.at, () => desk(s), [0, DESK.turn, 0])
  cable(s, [[5.2, 0.03, -4.9], [5.7, 0.03, -5.8], [6.6, 0.03, -6.4], [6.9, 0.03, -8], [6.62, 0.6, -9.5], [6.62, H, -9.5]], '#2a1d1c')
  return s.build()
}

export function newsMovers(): Mover[] {
  const [x, y, z] = onDesk(-0.36), c = Math.cos(DESK.turn), n = Math.sin(DESK.turn)
  return [drone([-3.05, 2.66, -5.6], 0.5), printout([DESK.at[0] + x * c + z * n, y + 0.3, DESK.at[2] - x * n + z * c], DESK.turn - 0.2)]
}
