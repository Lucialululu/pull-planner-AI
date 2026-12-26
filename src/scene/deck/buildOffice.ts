import * as THREE from 'three'
import { Sketch } from '../lines/Sketch'
import { blinking, make, type Mover } from '../retro/movers'
import { blades, bush, dice, mug, palm, pot, pouf, rug, runner, vine } from '../retro/props'
import { board, doorWall, moved, outline, plate, porthole, screenCase, strip, wall, type Slot } from './parts'
import { books, cable, rack, rackLamps, scattered, tapes } from '../retro/things'
import { BRICK, DARK, INK, MUSTARD, RUST, SAND, SHELL, TAN, TRIM, WINE } from '../retro/tones'
import { GATES, LEFT_DOOR, THICK } from './rooms'

const HULL = '#4a4753', GROUND = '#47424c', SLATE = '#3d3842', PLATE = '#221d24'
const { x: X0, z: DOOR } = LEFT_DOOR.office, X1 = 7.2, Z = -10, FRONT = 0.55, H = 4.22, SIDE = (Z + FRONT) / 2
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)

/** The one large screen. Everything else in the room is arranged around it. */
export const MAIN: Slot = { x: -0.1, y: 0.95, z: -8.7, turn: 0, w: 6.4, h: 3, cut: 0.5 }

/** All other screens have one size. What each one shows: a character, code, a graph, or nothing because it is off. */
export type Monitor = Slot & { shows: 'art' | 'code' | 'graph' | 'off' }
const WIDE = 1.3, TALL = 0.8
const screen = (shows: Monitor['shows'], x: number, y: number, z: number, turn: number, roll = 0): Monitor => ({ shows, x, y, z, turn, roll, w: WIDE, h: TALL, cut: 0.09 })
/** Beside the large screen, on arms, each a little askew. */
const AROUND = [
  screen('art', -4.5, 3.12, -8.75, 0.42, 0.045), screen('art', -4.42, 2.12, -8.6, 0.5, -0.03),
  screen('art', 4.3, 3.2, -8.65, -0.3, -0.05), screen('code', 4.12, 2.22, -8.5, -0.36, 0.03),
]

/** The control desk: an arc that reaches further to the right than to the left; its top slopes down to whoever stands there. */
const DESK = { x: 0.1, z: -2, near: 2.75, far: 3.8, from: -1.02, to: 1.42, low: 0.76, high: 1.03 }
const SLOPE = Math.atan2(DESK.high - DESK.low, DESK.far - DESK.near)
const onArc = (a: number, r: number): [number, number] => [DESK.x + Math.sin(a) * r, DESK.z - Math.cos(a) * r]
const topAt = (r: number) => DESK.low + ((r - DESK.near) / (DESK.far - DESK.near)) * (DESK.high - DESK.low)
const ON_DESK = ([['art', -0.76], ['art', 0.83], ['graph', 1.195]] as const).map(([shows, a]) => { const [x, z] = onArc(a, 3.92); return screen(shows, x, DESK.high + 0.12, z, -a) })

/** A few more on the right wall, for the view from the lobby. */
const WALL_Z = -3.75
const FOR_LOBBY = ([['art', 'code'], ['code', 'art'], ['art', 'off']] as const).flatMap((row, j) => row.map((shows, i) => screen(shows, X1 - 0.3, 1.2 + (2 - j) * (TALL + 0.09), WALL_Z + (i - 0.5) * (WIDE + 0.1), -Math.PI / 2)))
const MONITORS = [...AROUND, ...ON_DESK, ...FOR_LOBBY]
export const SCREENS: Slot[] = MONITORS.filter((m) => m.shows === 'art')
export const TERMINALS = MONITORS.filter((m) => m.shows !== 'art')

/** The windows onto the cosmos in the far right corner: one in each wall. */
const BACK_WINDOW = { x: 5.66, w: 1.85, y: 0.8, h: 2.9 }, SIDE_WINDOW = { x: -7.75 - SIDE, w: 3.7, y: 0.8, h: 2.9 }
const opening = (o: { x: number; y: number; w: number; h: number }) => moved(outline(o.w, o.h, 0.4), o.x, o.y)
function windowFrame(s: Sketch, o: typeof BACK_WINDOW, bars: number) {
  s.at([o.x, o.y, 0], () => {
    s.paint('metal', TRIM, () => {
      porthole(s, outline(o.w, o.h, 0.4), 0.55)
      for (let i = 1; i <= bars; i++) s.at([-o.w / 2 + (o.w * i) / (bars + 1), o.h / 2, -0.06], () => s.box(0.09, o.h, 0.1))
      s.at([0, o.h * 0.68, -0.06], () => s.box(o.w, 0.09, 0.1))
    })
  })
}

const LIT = ['#e8763a', '#7fd0c2', MUSTARD, '#e4d3b8', '#c8452c']
/** Draws on the sloping top at an angle and distance: x along the desk, z towards whoever stands there. */
const onTop = (s: Sketch, a: number, r: number, fn: () => void) => { const [x, z] = onArc(a, r); s.at([x, topAt(r) + 0.012, z], fn, [SLOPE, -a, 0]) }
const flatBox = (s: Sketch, x: number, z: number, w: number, d: number, h: number) => s.at([x, h / 2, z], () => s.box(w, h, d))
/** A sunken plate that holds one group of controls. */
const panelAt = (s: Sketch, a: number, r: number, w: number, d: number, fn: () => void) => onTop(s, a, r, () => { s.paint('metal', TRIM, () => flatBox(s, 0, 0, w + 0.06, d + 0.06, 0.014)); s.paint('plain', PLATE, () => flatBox(s, 0, 0, w, d, 0.03)); fn() })
/** Rows of buttons; about half of them are lit. */
function buttons(s: Sketch, a: number, r: number, nx: number, nz: number, seed: number) {
  const d = dice(seed), step = 0.115
  panelAt(s, a, r, nx * step + 0.05, nz * step + 0.05, () => {
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const on = d() > 0.5; s.paint(on ? 'light' : 'plain', on ? LIT[Math.floor(d(0, 5))] : ['#6b5a5e', '#50464d'][(i + j) % 2], () => flatBox(s, (i - (nx - 1) / 2) * step, (j - (nz - 1) / 2) * step, 0.075, 0.07, 0.065)) }
  })
}
function sliders(s: Sketch, a: number, r: number, n: number, seed: number) {
  const d = dice(seed)
  panelAt(s, a, r, n * 0.12 + 0.06, 0.46, () => {
    for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * 0.12, z = d(-0.14, 0.14); s.paint('plain', '#0d0a0d', () => flatBox(s, x, 0, 0.03, 0.38, 0.034)); s.paint('plain', i % 3 ? TAN : RUST, () => flatBox(s, x, z, 0.08, 0.055, 0.08)) }
  })
}
/** A lit plate with a pattern of fields to touch. */
function touch(s: Sketch, a: number, r: number, w: number, d: number, seed: number) {
  const roll = dice(seed)
  panelAt(s, a, r, w, d, () => {
    s.paint('light', '#163a3b', () => flatBox(s, 0, 0, w - 0.05, d - 0.05, 0.036))
    const nx = Math.round(w / 0.13), nz = Math.round(d / 0.13)
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) s.paint('light', roll() > 0.9 ? '#f0843a' : roll() > 0.45 ? '#6fc4b8' : '#2f7470', () => flatBox(s, (i - (nx - 1) / 2) * ((w - 0.06) / nx), (j - (nz - 1) / 2) * ((d - 0.06) / nz), 0.09, 0.09, 0.05))
  })
}
function stick(s: Sketch, a: number, r: number, lean: number) {
  onTop(s, a, r, () => {
    s.paint('metal', TRIM, () => s.lathe([[0.16, 0], [0.14, 0.05], [0.06, 0.09], [0.001, 0.09]], { sides: 8 }))
    s.paint('plain', INK, () => { s.bar([0, 0.06, 0], [lean * 0.12, 0.26, 0.04], 0.028, { sides: 5 }); s.bar([lean * 0.12, 0.25, 0.04], [lean * 0.16, 0.42, 0.03], 0.05, { sides: 6 }) })
    s.pane('ember', new THREE.OctahedronGeometry(0.045).translate(lean * 0.165, 0.45, 0.04))
  })
}

function desk(s: Sketch) {
  const n = 14, { near, far, low, high, from, to } = DESK
  const row = (points: [number, number][]) => Array.from({ length: n + 1 }, (_, i) => { const a = from + ((to - from) * i) / n; return points.map(([r, y]) => { const [x, z] = onArc(a, r); return V(x, y, z) }) })
  s.paint('ribs', SLATE, () => s.loft(row([[near + 0.42, 0], [near + 0.3, low - 0.1], [far + 0.1, high - 0.05], [far + 0.1, 0]])))
  s.paint('plain', '#5a525c', () => s.loft(row([[near, low - 0.1], [near, low], [far, high], [far + 0.26, high], [far + 0.26, high - 0.12]])))
  // light along the front edge and the foot
  for (const [r, y, up] of [[near - 0.006, low - 0.07, 0.04], [near + 0.41, 0.1, 0.06]]) for (let i = 0; i < n; i++) s.sheet((u, v) => { const [x, z] = onArc(from + ((to - from) * (i + u)) / n, r); return V(x, y + up * v, z) }, 1, 1, 'ember')

  // a dark rail for the small lamps that blink
  for (let i = 0; i < 21; i++) onTop(s, -0.6 + i * 0.09, 3.7, () => s.paint('plain', PLATE, () => flatBox(s, 0, 0, 0.35, 0.1, 0.02)))

  // the controls: groups of different kinds and sizes, denser towards the right
  tapes(s, [onArc(-0.93, 3.1)[0], topAt(3.1), onArc(-0.93, 3.1)[1]], 3, 3)
  buttons(s, -0.66, 3.05, 5, 4, 4)
  sliders(s, -0.42, 3.42, 5, 5)
  stick(s, -0.38, 2.97, -1)
  touch(s, -0.12, 3.2, 0.98, 0.66, 6)
  buttons(s, 0.14, 3.44, 4, 3, 7)
  buttons(s, 0.17, 3, 6, 2, 8)
  touch(s, 0.42, 3.42, 0.62, 0.42, 9)
  sliders(s, 0.43, 2.97, 4, 10)
  stick(s, 0.61, 3.1, 1)
  buttons(s, 0.84, 3.02, 6, 4, 11)
  touch(s, 1.1, 3.05, 0.6, 0.5, 12)
  // and what the people who work here have put down
  const put = (a: number, r: number, fn: () => void) => { const [x, z] = onArc(a, r); s.at([x, topAt(r), z], fn, [0, -a, 0]) }
  put(0.27, 3.86, () => { mug(s, [0, 0, 0], '#c4532c'); mug(s, [0.17, 0, 0.05], TAN) })
  put(-0.34, 3.88, () => { pot(s, 0.13, 0.18, TAN, 6); s.at([0, 0.14, 0], () => bush(s, 0.42, 15, 8)) })
  put(0.5, 3.88, () => books(s, [0, 0, 0], 3, 6))
  put(1.35, 3.2, () => books(s, [0, 0, 0], 4, 9))
}

/** The control room: one large screen, smaller ones gathered around it, and a dark desk full of controls. */
export function buildOffice() {
  const s = new Sketch()
  s.paint('tile', GROUND, () => plate(s, X0, X1, Z, FRONT, 0))
  s.paint('ceiling', DARK, () => plate(s, X0, X1, Z, FRONT, H))
  s.at([0, 0, Z], () => { s.paint('panel', HULL, () => wall(s, X0, X1, H, { hole: opening(BACK_WINDOW) })); windowFrame(s, BACK_WINDOW, 1); strip(s, [X0 + 0.3, 0.16, 0.01], [X1 - 0.3, 0.16, 0.01], [0, 0.06, 0]) })
  s.at([0, 0, FRONT], () => s.paint('panel', HULL, () => wall(s, -X1, -X0, H)), [0, Math.PI, 0])
  doorWall(s, X0, DOOR, Z, FRONT, H, GATES.office.shape, THICK, HULL)

  // the large screen stands free of the wall, on two feet
  s.at([MAIN.x, MAIN.y, MAIN.z], () => board(s, MAIN.w, MAIN.h, MAIN.cut, { body: '#6d6268', face: '#0a1214' }))
  for (const x of [-2.2, 1.7]) s.paint('ribs', SLATE, () => s.at([MAIN.x + x, 0.5, MAIN.z - 0.3], () => s.box(0.7, 1, 0.4)))
  // the arms of the others reach out from behind it
  s.paint('metal', TRIM, () => {
    for (const m of AROUND) s.bar([m.x, m.y + TALL / 2, m.z - 0.12], [MAIN.x + Math.sign(m.x) * (MAIN.w / 2 - 0.1), m.y + 0.2, MAIN.z - 0.35], 0.05, { sides: 5 })
    for (const m of ON_DESK) s.bar([m.x, DESK.high - 0.02, m.z], [m.x, DESK.high + 0.25, m.z - 0.02], 0.06, { sides: 5 })
  })
  MONITORS.forEach((o) => screenCase(s, o, '#7a6c70'))
  desk(s)

  // the right wall: the second window, then screens and cabinets
  s.at([X1, 0, SIDE], () => {
    const long = (FRONT - Z) / 2
    s.paint('panel', HULL, () => wall(s, -long, long, H, { hole: opening(SIDE_WINDOW) }))
    windowFrame(s, SIDE_WINDOW, 2)
    s.at([WALL_Z - SIDE, 1.05, 0.2], () => board(s, 2.96, 2.84, 0.4, { face: '#1b161c' }))
    RACKS.forEach(([x, w, h], i) => s.at([x, 0, 0.32], () => rack(s, w, h, i + 3)))
  }, [0, -Math.PI / 2, 0])

  // one group of green in the light of the windows
  s.at([5.95, 0, -8.95], () => { pot(s, 0.46, 0.6, SHELL); s.at([0, 0.52, 0], () => { palm(s, 1.45, 61, 9, 1.05); bush(s, 0.7, 62, 6) }) })
  s.at([5.05, 0, -8.5], () => { pot(s, 0.3, 0.42, '#a3563c', 7); s.at([0, 0.35, 0], () => blades(s, 1.15, 63, 9)) })
  s.at([6.45, 0, -7.8], () => { pot(s, 0.26, 0.34, SAND, 7); s.at([0, 0.28, 0], () => bush(s, 0.8, 64, 9)) })
  // and one that has settled on top of the large screen
  s.at([-3.05, MAIN.y + MAIN.h + 0.1, MAIN.z - 0.05], () => { bush(s, 0.42, 65, 7); s.at([0.1, 0, 0.16], () => vine(s, 0.75, 66)); s.at([-0.24, 0, 0.16], () => vine(s, 1.2, 67)); s.at([0.42, 0, 0.16], () => vine(s, 0.4, 68)) })

  // cables hang under the ceiling and run over the floor to the desk
  const top = MAIN.y + MAIN.h
  for (const [a, b, c, hex] of [
    [[-5.2, H, -6.8], [-2.9, 3.96, -7.7], [-1.5, top, MAIN.z - 0.2], INK], [[-0.4, H, -6.3], [1.2, 3.98, -7.7], [2.5, top, MAIN.z - 0.2], '#8a3c26'],
    [[2.2, H, -4.6], [4.1, 3.84, -6], [6.6, H, -6.4], '#3f7f79'],
  ] as const) cable(s, [[...a], [...b], [...c]], hex, 0.032)
  for (const [a, x, hex] of [[-0.5, -2.3, INK], [-0.34, -2.1, '#8a3c26'], [0.36, 1.6, INK], [0.46, 1.9, '#3f7f79']] as const) { const [bx, bz] = onArc(a, DESK.far + 0.1); cable(s, [[bx, 0.5, bz], [bx * 1.1, 0.04, bz - 0.5], [(bx + x) / 2 - 0.4, 0.03, -7.1], [x, 0.04, -7.9], [x, 0.5, MAIN.z - 0.08]], hex, 0.036) }
  // two tubes of light, hung up at odd angles
  for (const [at, turn, long, hex] of [[[-1.9, 3.92, -5.4], 0.5, 1.9, '#8fd8cb'], [[3.6, 3.8, -5.3], -0.35, 1.5, '#ffb36a']] as const) s.at([...at], () => { s.paint('light', hex, () => s.box(long, 0.05, 0.07)); s.paint('metal', TRIM, () => { s.at([0, 0.06, 0], () => s.box(long + 0.12, 0.06, 0.13)); for (const k of [-1, 1]) s.bar([k * long * 0.38, 0.08, 0], [k * long * 0.38, H - at[1], 0], 0.018, { sides: 3 }) }) }, [0, turn, 0])

  // where the people sit who have no chair
  s.at([0.35, 0, -2.7], () => rug(s, [[2.2, SAND], [2.03, WINE], [1.75, BRICK], [1, SAND], [0.88, '#3f5f5c']], 15))
  pouf(s, [-1.55, 0.02, -3.55], 0.44, RUST)
  scattered(s, [[1.75, -3.7, 0.4, 'text'], [2.1, -3.45, -0.5, 'plot']], 0.03)
  s.at([X0 + 1.4, 0, DOOR + 0.5], () => runner(s, 2.4, 2.2, '#3f5f5c', TAN), [0, Math.PI / 2 + 0.06, 0])
  return s.build()
}

/** The cabinets along the right wall, as seen from it: where, how wide and how high. */
const RACKS = [[3.35, 1.3, 2.7], [4.62, 1.15, 3.1]] as const

export function officeMovers(): Mover[] {
  const parts = 3, lamps = (part: number) => (s: Sketch) => {
    s.at([X1, 0, SIDE], () => RACKS.forEach(([x, w, h], i) => s.at([x, 0, 0.32], () => rackLamps(s, w, h, (part + i) % parts, parts))), [0, -Math.PI / 2, 0])
    // and small ones on the edge of the desk
    for (let i = part; i < 21; i += parts) onTop(s, -0.6 + i * 0.09, 3.7, () => s.paint('light', LIT[(i * 2) % 5], () => flatBox(s, 0, 0, 0.055, 0.05, 0.04)))
  }
  const at = V(MAIN.x, MAIN.y + MAIN.h * 0.5, MAIN.z + 0.95)
  /** The planet is made of light: every face has its own shade, land is bright and sea is dark. */
  const planet = (s: Sketch) => {
    const g = new THREE.IcosahedronGeometry(0.68, 2), p = g.getAttribute('position'), v = [V(0, 0, 0), V(0, 0, 0), V(0, 0, 0)]
    for (let i = 0; i < p.count; i += 3) {
      v.forEach((q, k) => q.fromBufferAttribute(p, i + k))
      const m = v[0].clone().add(v[1]).add(v[2]).divideScalar(3 * 0.68), land = Math.sin(m.x * 3.1 + 4) + Math.sin(m.y * 3.7 + 1.4) + Math.sin(m.z * 3.3 + 5.2) > 0.35
      const face = new THREE.BufferGeometry().setFromPoints(v)
      s.paint('light', land ? ['#a8efe0', '#86d8ca', '#6cc2b6'][(i / 3) % 3] : ['#1f5c5c', '#255f62', '#1a5053'][(i / 3) % 3], () => s.solid(face))
    }
  }
  const ring = (r: number, thick: number, arc: number) => make((s) => s.pane('ember', new THREE.TorusGeometry(r, thick, 4, 20, arc)))
  return [
    ...[[2.6, 1.7, 0], [3.7, 1.9, 1], [4.9, 3.9, 0.4]].map(([every, on, from], i) => blinking(lamps(i), every, on, from)),
    { built: make(planet), move: (t, o) => { o.position.copy(at); o.position.y += 0.04 * Math.sin(t * 0.7); o.rotation.set(0.25, t * 0.16, 0.18) } },
    { built: ring(1.02, 0.03, 4.9), move: (t, o) => { o.position.copy(at); o.rotation.set(1.3, 0.28, t * -0.3) } },
  ]
}
