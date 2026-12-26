import * as THREE from 'three'
import { Sketch, type Built } from '../lines/Sketch'
import { dome } from './dome'
import { banner, blades, bush, crate, cushion, dice, hologram, mug, palm, pot, rug, runner, sweeper, vending, vine } from '../retro/props'
import { arcBand, archway, bentWall, dense, frame, moved, pill, rolled, slab, strip, wall, type Flat } from './parts'
import { DESK, DRUM, GATES, THICK } from './rooms'

// The lobby is a low-poly room: every shape has few corners and a painted texture, and no lines are drawn.
const WALL = '#5b4a4b', TRIM = '#91807a', FLOOR_TONE = '#62504f', FRAME = '#ab9a90', DARK = '#382c2f', SHELL = '#c4b5aa', SEAT = '#b5482a'

const HEIGHT = 10
const FRONT = 20, LEFT = -15, RIGHT = 15, BACK = -12
/** The gallery in front of the office: its floor, and how far it reaches at the lift. */
const UP = 4.1, EDGE = -2.8
/** The round lift where the gallery ends: its middle, the shaft, and the balcony around it. */
const LIFT = { x: -3.55, z: -4.3, r: 1.05, out: EDGE + 4.3 }
/** The opening under the dome: its middle and its outline, a soft uneven oval. */
const EYE = { x: 3.7, z: -2.1 }
const rim = (a: number) => {
  const c = Math.cos(a) / 8.3, n = Math.sin(a) / 8.7
  return (1 / Math.hypot(c, n)) * (1 + 0.035 * Math.sin(3 * a + 0.6))
}

/** The round front of the news room, from the left side of the hall to the corner behind the lift. */
const ARC = { from: Math.asin((LEFT - DRUM.x) / DRUM.r), to: Math.PI / 2 }
const drum = (from: number, to: number, r: number, n = 16): Flat => Array.from({ length: n + 1 }, (_, i) => { const a = from + ((to - from) * i) / n; return [DRUM.x + Math.sin(a) * r, DRUM.z + Math.cos(a) * r] })

/** The hall from above. */
const FLOOR: Flat = [[LEFT, FRONT], ...drum(ARC.from, ARC.to, DRUM.r), [-4.6, BACK], [10.6, BACK], [RIGHT, -3], [RIGHT, FRONT]]

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)

/** A band that follows a path seen from above, with light along its foot. Only its outline is drawn. */
function ribbon(s: Sketch, path: [number, number][], y0: number, y1: number, thick: number, loop = false) {
  const last = path.length - 1
  const side = path.map(([x, z], i) => {
    const [ax, az] = path[i ? i - 1 : loop ? last : 0], [bx, bz] = path[i < last ? i + 1 : loop ? 0 : last], l = Math.hypot(bx - ax, bz - az)
    return { x, z, nx: -(bz - az) / l, nz: (bx - ax) / l }
  })
  // `by` is how far behind its face
  const row = (by: number, y: number) => side.map((q) => V(q.x - q.nx * by, y, q.z - q.nz * by))
  const rows = [row(0, y0), row(0, y1), row(thick, y1), row(thick, y0)]
  if (loop) s.loft(rows[0].map((_, i) => rows.map((r) => r[i])), { weight: 'contour', crease: 180, loop })
  else {
    // what stands behind it has a floor of its own, so its face and its top are enough
    const skin: number[] = []
    for (let k = 0; k < 2; k++) for (let i = 0; i < last; i++) for (const q of [rows[k][i], rows[k][i + 1], rows[k + 1][i + 1], rows[k][i], rows[k + 1][i + 1], rows[k + 1][i]]) skin.push(q.x, q.y, q.z)
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(skin, 3))
    s.solid(g, { weight: 'contour', crease: 180, open: true })
  }
  const a = row(-0.008, y0 + 0.13), b = row(-0.008, y0 + 0.21)
  for (let i = 0; i < last + (loop ? 1 : 0); i++) { const j = (i + 1) % path.length; s.sheet((u, v) => a[i].clone().lerp(a[j], u).lerp(b[i].clone().lerp(b[j], u), v), 1, 1, 'ember') }
}

/** The gallery follows the round front of the news room, then swings back and around the lift. */
function gallery(s: Sketch) {
  const { x, z, r, out } = LIFT, low = UP - 0.4
  const ring = (a: number): [number, number] => [x + Math.sin(a) * out, z + Math.cos(a) * out]
  const sweep = new THREE.CatmullRomCurve3([...drum(-0.65, 0.78, DRUM.r + 1.3, 8), [-4.85, -1.5], [-4.5, -2.55], ring(-0.35)].map(([a, c]) => V(a, 0, c)), false, 'centripetal').getSpacedPoints(18)
  const n = 9, turn = Math.PI * 1.22 + 0.35
  const path: [number, number][] = [...sweep.slice(0, -1).map((q): [number, number] => [q.x, q.z]), ...Array.from({ length: n + 1 }, (_, i) => ring(-0.35 + (turn * i) / n))]
  s.paint('ribs', TRIM, () => ribbon(s, path, low, UP + 0.24, 0.24))
  // its floor; from below one sees the underside
  const floor = new THREE.Shape([...path, [-4.6, -5], [LEFT, -5]].map(([a, c]) => new THREE.Vector2(a, -c)))
  s.paint('tile', DARK, () => s.solid(new THREE.ExtrudeGeometry(floor, { depth: 0.36, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, low + 0.02, 0), { silent: true }))
  s.at([x, 0, z], () => {
    s.paint('ribs', WALL, () => s.drum(r, r, low + 0.2, { sides: 12, hollow: true, silent: true }))
    // its door on the floor of the hall, with light between the two leaves
    s.at([0, 0, r * 0.97], () => {
      const p = archway(1.3, 2.6, 0.5, 2)
      s.paint('metal', TRIM, () => s.solid(new THREE.ExtrudeGeometry(new THREE.Shape(p.map(([q, y]) => new THREE.Vector2(q, y))), { depth: 0.08, bevelEnabled: false }), { silent: true }))
      s.paint('metal', DARK, () => s.solid(new THREE.ShapeGeometry(new THREE.Shape(archway(1.08, 2.46, 0.42, 2).map(([q, y]) => new THREE.Vector2(q, y)))).translate(0, 0, 0.1), { silent: true, open: true }))
      s.pane('ember', new THREE.PlaneGeometry(0.06, 2).translate(0, 1.2, 0.11))
      s.pane('ember', new THREE.PlaneGeometry(0.42, 0.1).translate(0, 2.95, 0.02))
    })
  }, [0, 0.1, 0])
}

/** The round wall of the news room with its doorway, and light along its foot and under the gallery. */
function newsFront(s: Sketch) {
  const { at, turn, low: shape } = GATES.news, r = DRUM.r
  s.at(at, () => rolled(s, r, () => {
    const x0 = (ARC.from - turn) * r, x1 = (ARC.to - turn) * r, half = shape[shape.length - 1][0]
    s.paint('panel', WALL, () => bentWall(s, x0, x1, 3.76, shape, 'edge', 1))
    s.paint('metal', FRAME, () => frame(s, dense(shape, 1), 0.5, { wide: 0.34, out: 0.24 }))
    // the sill reaches the floor of the room
    s.paint('metal', DARK, () => s.sheet((u, v) => V((u - 0.5) * 2 * half, 0.002, -(THICK + 0.02) * (1 - v)), 6, 1, { silent: true }))
    for (const [a, b, y] of [[x0, -half - 0.6, 0.2], [half + 0.6, x1, 0.2]]) s.sheet((u, v) => V(a + (b - a) * u, y + 0.07 * v, 0.012), 6, 1, 'ember')
  }), [0, turn, 0])
}

/** A globe, and hoops around it. They turn slowly under the dome; one hoop carries light. */
const HOOPS = [[1.05, 1.15, 0.5], [1.5, 0.22, -0.34], [1.95, 1.0, -0.5]] as const
function globe(s: Sketch) {
  s.paint('panel', '#c98a5e', () => s.solid(new THREE.IcosahedronGeometry(0.6, 1), { silent: true }))
}
function hoop(s: Sketch, r: number, lit: boolean) {
  s.paint('metal', TRIM, () => s.lathe([[r - 0.06, -0.1], [r + 0.06, -0.1], [r + 0.06, 0.1], [r - 0.06, 0.1], [r - 0.06, -0.1]], { silent: true, open: true, sides: 16 }))
  if (lit) s.pane('ember', new THREE.CylinderGeometry(r + 0.07, r + 0.07, 0.08, 16, 1, true))
}

/** The round desk in the middle of the hall. */
function desk(s: Sketch) {
  s.at([DESK.x, 0, DESK.z], () => {
    s.paint('plain', SHELL, () => s.lathe([[1.4, 0], [1.08, 0.8]], { silent: true, open: true, sides: 10 }))
    s.paint('plain', '#dccdc0', () => s.lathe([[1.08, 0.78], [1.56, 0.84], [1.56, 0.98], [0.95, 0.98], [0.95, 0.86]], { silent: true, open: true, sides: 10 }))
    s.paint('plain', '#1c1110', () => s.solid(new THREE.CircleGeometry(0.96, 10).rotateX(-Math.PI / 2).translate(0, 0.88, 0), { silent: true }))
    s.pane('ember', new THREE.CylinderGeometry(1.57, 1.57, 0.06, 10, 1, true).translate(0, 0.91, 0))
    s.pane('ember', new THREE.RingGeometry(0.42, 0.5, 10).rotateX(-Math.PI / 2).translate(0, 0.9, 0))
    // what people left on it
    mug(s, [1.1, 0.98, 0.72], '#d8b48c')
    s.at([-1.02, 1, 0.75], () => { for (const [i, hex] of ['#c79a6c', '#e4d3b8'].entries()) s.at([0.02 * i, 0.02 * i, 0], () => s.paint('plain', hex, () => s.box(0.3, 0.02, 0.4, { silent: true })), [0, 0.4 + i * 0.5, 0]) })
  })
}

/** A tall window onto the cosmos, flat in a wall. */
function window_(s: Sketch, x: number, w: number) {
  const shape = pill(w, 1.1, 7.6, 4), on = (p: Flat) => new THREE.Shape(p.map(([a, b]) => new THREE.Vector2(a, b)))
  s.at([x, 0, 0], () => {
    const rim = on(pill(w + 0.36, 0.92, 7.78, 4))
    rim.holes.push(new THREE.Path(shape.map(([a, b]) => new THREE.Vector2(a, b))))
    s.paint('metal', TRIM, () => s.solid(new THREE.ExtrudeGeometry(rim, { depth: 0.12, bevelEnabled: false }), { silent: true }))
    s.pane('glass', new THREE.ShapeGeometry(on(shape)).translate(0, 0, 0.012))
    s.paint('metal', TRIM, () => { for (const y of [2.8, 5]) s.at([0, y, 0.06], () => s.box(w, 0.1, 0.08, { silent: true })) })
  })
}

/** A round bench with cushions about a low table, on a carpet, under a lamp. */
const LOUNGE = { x: 6.9, z: 2.3 }
function lounge(s: Sketch) {
  s.at([LOUNGE.x, 0, LOUNGE.z], () => {
    rug(s, [[3.3, '#c79a6c'], [3.08, '#7c2a1e'], [2.5, '#3b1d1f'], [2.36, '#c79a6c'], [2.24, '#8f2f1f'], [1.2, '#3b1d1f'], [0.95, '#c79a6c']])
    s.paint('panel', DARK, () => slab(s, arcBand(1.7, 2.1, 1.15, 4.65, 9), 0, 0.14))
    s.paint('plain', SHELL, () => { slab(s, arcBand(1.44, 2.36, 0.95, 4.85, 9), 0.14, 0.36); slab(s, arcBand(2.14, 2.42, 1.05, 4.75, 9), 0.36, 0.96) })
    s.paint('cloth', SEAT, () => { slab(s, arcBand(1.5, 2.16, 1, 4.8, 9), 0.36, 0.5); slab(s, arcBand(2.04, 2.16, 1.15, 4.65, 9), 0.5, 0.86) })
    for (const [i, [a, hex]] of ([[1.4, '#d8b48c'], [1.75, '#4f8d86'], [2.9, '#c4532c'], [3.55, '#d8b48c'], [3.9, '#8a4a5e'], [4.45, '#4f8d86']] as const).entries()) cushion(s, [Math.sin(a) * 1.82, 0.47, Math.cos(a) * 1.82], a + (i % 2 ? 0.2 : -0.15), hex)
    // the table, with a plant, cups and something to read
    s.paint('plain', SHELL, () => s.lathe([[0.42, 0], [0.3, 0.1], [0.3, 0.32], [0.7, 0.38], [0.7, 0.46], [0.001, 0.46]], { silent: true, open: true, sides: 8 }))
    s.at([-0.18, 0.46, -0.2], () => { pot(s, 0.17, 0.2, '#d8b48c', 6); s.at([0, 0.16, 0], () => bush(s, 0.5, 4, 8)) })
    mug(s, [0.36, 0.46, 0.2], '#4f8d86')
    mug(s, [0.02, 0.46, 0.42], '#c4532c')
    s.at([0.38, 0.48, -0.22], () => s.paint('plain', '#e4d3b8', () => s.box(0.3, 0.03, 0.38, { silent: true })), [0, 0.5, 0])
  })
  // the lamp bends over the end of the bench
  s.paint('metal', TRIM, () => {
    const path: [number, number, number][] = [[11, 0.06, 2.4], [11.05, 1.7, 2.45], [10.9, 2.7, 2.7], [10.6, 3.05, 3], [10.35, 2.9, 3.2]]
    s.at([11, 0, 2.4], () => s.drum(0.34, 0.3, 0.07, { sides: 8, silent: true }))
    for (let i = 0; i + 1 < path.length; i++) s.bar(path[i], path[i + 1], 0.04, { sides: 4, silent: true })
    s.at([10.35, 2.6, 3.2], () => s.lathe([[0.36, 0], [0.12, 0.3], [0.001, 0.32]], { silent: true, open: true, sides: 8 }))
  })
  s.pane('ember', new THREE.CircleGeometry(0.28, 8).rotateX(Math.PI / 2).translate(10.35, 2.63, 3.2))
}

/** Plants, carpets and what else has gathered in the hall. */
function life(s: Sketch) {
  s.at([DESK.x, 0, DESK.z], () => rug(s, [[3, '#c79a6c'], [2.8, '#3b1d1f'], [2.62, '#9a3420'], [2.1, '#c79a6c'], [1.98, '#7c2a1e']]))
  // carpets that lead to three of the doorways
  const { news, quarters } = GATES
  s.at([news.at[0] + Math.sin(news.turn) * 1.75, 0, news.at[2] + Math.cos(news.turn) * 1.75], () => runner(s, 2.6, 2.9), [0, news.turn, 0])
  s.at([quarters.at[0] + Math.sin(quarters.turn) * 1.7, 0, quarters.at[2] + Math.cos(quarters.turn) * 1.7], () => runner(s, 2, 2.6, '#4b2230'), [0, quarters.turn, 0])
  s.at([6.7, 0, -7.1], () => runner(s, 2.6, 2.6))

  // big plants in the corners
  const tree = (x: number, z: number, high: number, seed: number, r = 0.56) => s.at([x, 0, z], () => { pot(s, r, 0.7, SHELL); s.at([0, 0.62, 0], () => { palm(s, high, seed, 10, 1.5 + high * 0.12); bush(s, 0.8, seed + 3, 6) }) })
  tree(-1.5, -10.6, 2.7, 3)
  tree(13.5, 0, 2.5, 8)
  tree(-12.2, 3.6, 2.9, 5, 0.6)
  tree(2.95, -10.9, 2, 14)
  const small = (x: number, z: number, kind: 'bush' | 'blades', size: number, seed: number, r = 0.36) => s.at([x, 0, z], () => { pot(s, r, 0.5, '#7a5344', 7); s.at([0, 0.42, 0], () => (kind === 'bush' ? bush : blades)(s, size, seed)) })
  small(-1.75, -4.9, 'blades', 1.35, 21)
  small(-2.6, -9.9, 'bush', 1.1, 22)
  small(10.6, -10, 'blades', 1.5, 23)
  small(14, -3, 'bush', 1.2, 24)
  small(-11, 4.4, 'bush', 1.2, 25)

  // a snack corner against the back wall, with the times of departure above it
  s.at([0.05, 0, -11.55], () => vending(s, '#5a4648', 1), [0, 0.04, 0])
  s.at([1.68, 0, -11.55], () => vending(s, '#3f5f5c', 2), [0, -0.05, 0])
  s.at([0.8, 3.7, BACK + 0.12], () => {
    s.paint('metal', TRIM, () => s.box(4.1, 1.7, 0.2, { silent: true }))
    s.paint('plain', '#160c0b', () => s.at([0, 0, 0.1], () => s.box(3.8, 1.42, 0.04, { silent: true })))
    const d = dice(9)
    for (let row = 0; row < 4; row++) for (const [x, w] of [[-1.7, 0.5], [-0.95, 1.2], [0.6, 0.42], [1.2, 0.5]]) s.pane('ember', new THREE.PlaneGeometry(w * d(0.65, 1), 0.13).translate(x + w / 2, 0.46 - row * 0.31, 0.13))
  })
  s.at([1.9, 8.3, BACK], () => banner(s, 1.25, 3, '#7c2a1e', '#d8b48c'))
  s.at([-2.6, 8.3, BACK], () => banner(s, 1.25, 3, '#7c2a1e', '#d8b48c'))

  // luggage by the wall of the news room
  crate(s, [-10.1, 0, 4.9], [1, 0.8, 0.8], 0.3, '#8a6248')
  crate(s, [-10, 0.8, 4.85], [0.7, 0.5, 0.6], 0.6, '#4f706b')
  crate(s, [9.3, 0, -9.4], [0.9, 0.7, 0.7], -0.5, '#8a6248')

  // green along the gallery, and strands from the edge of the opening
  const along = DRUM.r + 1.32
  const g = dice(31)
  for (const [a, long] of [[-0.42, 1.7], [-0.36, 1.1], [-0.3, 0.7], [-0.04, 0.55], [0.02, 0.8], [0.62, 0.7], [0.68, 1.5], [0.73, 1], [0.79, 1.9]]) s.at([DRUM.x + Math.sin(a) * along, UP + 0.24, DRUM.z + Math.cos(a) * along], () => vine(s, long + 0.24, Math.round(a * 100) + 90), [0, a, 0])
  for (const a of [-0.36, -0.02, 0.7]) s.at([DRUM.x + Math.sin(a) * (along - 0.3), UP + 0.1, DRUM.z + Math.cos(a) * (along - 0.3)], () => { for (let i = 0; i < 3; i++) s.at([(i - 1) * 0.42, 0, 0], () => bush(s, 0.62 + g(0, 0.2), 40 + i, 7)) }, [0, a, 0])
  for (const [a, long] of [[3.55, 1.5], [3.62, 2.3], [3.7, 1.2], [5.72, 1.4], [5.8, 2.3], [5.88, 1.1], [2.75, 1.6], [2.83, 1]]) s.at([EYE.x + Math.cos(a) * (rim(a) + 0.02), HEIGHT - 0.95, EYE.z + Math.sin(a) * (rim(a) + 0.02)], () => vine(s, long, Math.round(a * 50)))
}

/** What moves: its shape, and where it is at a time in seconds. */
export type Mover = { built: Built; move: (t: number, o: THREE.Object3D) => void }
export function lobbyMovers(): Mover[] {
  const make = (fn: (s: Sketch) => void) => { const s = new Sketch(); fn(s); return s.build() }
  const above = (o: THREE.Object3D) => o.position.set(0.1, 7.5, -2.4)
  return [
    { built: make(globe), move: (t, o) => { above(o); o.rotation.y = t * 0.12 } },
    ...HOOPS.map(([r, x, z], i): Mover => ({ built: make((s) => hoop(s, r, i === 1)), move: (t, o) => { above(o); o.rotation.set(x + Math.sin(t * 0.13 + i * 2) * 0.35, t * (i % 2 ? -0.1 : 0.08), z) } })),
    { built: make(hologram), move: (t, o) => { o.position.set(DESK.x, 2.05 + Math.sin(t * 0.9) * 0.06, DESK.z); o.rotation.set(0.6, t * 0.35 + 0.9, 0) } },
    {
      // it goes around the carpet, stopping now and then to look about
      built: make(sweeper),
      move: (t, o) => {
        const pause = 0.6 * Math.sin(t * 0.5), a = t * 0.16 + 0.55 + pause * 0.32
        o.position.set(DESK.x + Math.sin(a) * 3.45, 0, DESK.z + Math.cos(a) * 3.45)
        o.rotation.y = a + Math.PI / 2 + 0.25 * Math.sin(t * 1.3)
      },
    },
  ]
}

export function buildLobby() {
  const s = new Sketch()
  // the floor ends at the doorways; behind them each room has its own
  const floor = new THREE.Shape(FLOOR.map(([x, z]) => new THREE.Vector2(x, -z)))
  s.paint('tile', FLOOR_TONE, () => s.solid(new THREE.ShapeGeometry(floor).rotateX(-Math.PI / 2), { silent: true, open: true }))
  desk(s)

  // the ceiling opens under a dome of glass; a band runs around the opening
  const ring = (by: number): Flat => Array.from({ length: 26 }, (_, i) => { const a = (i / 26) * Math.PI * 2, r = rim(a) + by; return [Math.cos(a) * r, Math.sin(a) * r] })
  const ceiling = new THREE.Shape([[LEFT, FRONT], [RIGHT, FRONT], [RIGHT, BACK], [LEFT, BACK]].map(([x, z]) => new THREE.Vector2(x, -z)))
  ceiling.holes.push(new THREE.Path(ring(0.1).map(([x, z]) => new THREE.Vector2(EYE.x + x, -(EYE.z + z)))))
  s.paint('ceiling', DARK, () => s.solid(new THREE.ShapeGeometry(ceiling).rotateX(-Math.PI / 2).translate(0, HEIGHT, 0), { silent: true, open: true }))
  s.at([EYE.x, 0, EYE.z], () => {
    s.paint('ribs', TRIM, () => ribbon(s, ring(0), HEIGHT - 1.05, HEIGHT + 0.6, 0.24, true))
    s.paint('metal', '#7a5a4a', () => s.at([0, HEIGHT + 0.58, 0], () => dome(s, (a) => rim(a) + 0.1, 6.4, 30, 0.02, true)))
  })

  // left: the news room comes out into the hall as a drum, the office stands back above it
  newsFront(s)
  s.at([0, 0, -5], () => {
    const { office } = GATES
    s.at([0, UP, 0], () => s.paint('panel', WALL, () => wall(s, LEFT, -4.6, HEIGHT - UP, { door: moved(office.low, office.at[0], 0) })))
    s.at([office.at[0], UP, 0], () => s.paint('metal', FRAME, () => frame(s, office.low, 0.5)))
  })
  s.at([-4.6, 0, (BACK - 5) / 2], () => s.paint('panel', WALL, () => wall(s, -3.5, 3.5, HEIGHT)), [0, Math.PI / 2, 0])
  gallery(s)

  // back: three round steps up to the observatory
  const arch = GATES.upcoming.low
  s.at([0, 0, BACK], () => s.paint('panel', WALL, () => wall(s, -4.6, 10.6, HEIGHT, { hole: moved(arch, 6.7, 0.9) })))
  s.at([6.7, 0.9, BACK], () => s.paint('metal', FRAME, () => frame(s, arch, 0.6, { standing: false, wide: 0.4, out: 0.26 })))
  for (const [i, r] of [3.4, 2.75, 2.1].entries()) s.paint('tile', ['#8a6b5e', '#9a7868', '#aa8672'][i], () => s.solid(new THREE.CylinderGeometry(r, r, 0.3, 9, 1, false, -Math.PI / 2, Math.PI).translate(6.7, 0.15 + 0.3 * i, BACK), { silent: true }))

  // right: a slanted wall with the hatch of my quarters
  s.at([12.8, 0, -7.5], () => {
    const door = GATES.quarters.low
    s.paint('panel', WALL, () => wall(s, -5.01, 5.01, HEIGHT, { door }))
    s.paint('metal', FRAME, () => frame(s, door, 0.5, { wide: 0.36, out: 0.24 }))
    strip(s, [-4.7, 0.2, 0.01], [-2.2, 0.2, 0.01], [0, 0.07, 0])
    strip(s, [2.2, 0.2, 0.01], [4.7, 0.2, 0.01], [0, 0.07, 0])
  }, [0, -1.116, 0])

  // the long sides
  for (const [x, turn, from] of [[RIGHT, -Math.PI / 2, -3], [LEFT, Math.PI / 2, -5]] as const) {
    const long = FRONT - from
    s.at([x, 0, (FRONT + from) / 2], () => {
      if (x > 0) s.paint('panel', WALL, () => wall(s, -long / 2, long / 2, HEIGHT))
      else {
        // where the news room lies behind it, it begins above the gallery
        const end = long / 2, low = end - 3.8
        s.paint('panel', WALL, () => s.solid(new THREE.ShapeGeometry(new THREE.Shape([[-end, 0], [low, 0], [low, 3.8], [end, 3.8], [end, HEIGHT], [-end, HEIGHT]].map(([a, b]) => new THREE.Vector2(a, b)))), { silent: true, open: true }))
      }
      const n = Math.round(long / 2.4)
      for (let i = 1; i < n; i++) { const q = -long / 2 + (long * i) / n; s.at([q, HEIGHT / 2, 0.14], () => s.paint('ribs', TRIM, () => s.box(0.36, HEIGHT, 0.34, { silent: true }))) }
      // tall windows between the pillars; from the rooms they are what lies beyond the doorway
      for (let i = x > 0 ? 1 : 0; i < (x > 0 ? n : n - 1); i++) window_(s, -long / 2 + (long * (i + 0.5)) / n, long / n - 1.1)
      strip(s, [-long / 2 + 0.3, 0.2, 0.01], [long / 2 - (x > 0 ? 0.3 : 4.5), 0.2, 0.01], [0, 0.07, 0])
    }, [0, turn, 0])
  }
  // the front, seen only from the rooms
  s.at([0, 0, FRONT], () => {
    s.paint('panel', WALL, () => wall(s, -RIGHT, -LEFT, HEIGHT))
    for (let i = 0; i < 8; i++) window_(s, LEFT + 30 * ((i + 0.5) / 8), 2.6)
  }, [0, Math.PI, 0])
  lounge(s)
  life(s)
  return s.build()
}
