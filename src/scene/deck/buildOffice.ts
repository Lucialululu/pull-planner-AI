import * as THREE from 'three'
import { Sketch } from '../lines/Sketch'
import { arcBand, bareWall, canopy, doorWall, joints, lightLoop, flat, lightPanel, outline, outlineAt, panel, plate, slab, strip, wall, type Slot } from './parts'
import { GATES, LEFT_DOOR, THICK } from './rooms'

const { x: X0, z: DOOR } = LEFT_DOOR.office, X1 = 7.2, Z = -10, FRONT = 0.55, H = 4.22
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
/** The three panels on the wall: a star map, the screens, and a globe. */
const PANEL = { y: 1.28, h: 2.66 }
const MAP = { x: -3.86, w: 2.76 }, SCREEN = { x: 0.62, w: 5.44 }, GLOBE = { x: 5.1, w: 2.76 }

/** All screens have the same size. What each one shows: a character, code, a graph, or nothing because it is off. */
export type Monitor = Slot & { shows: 'art' | 'code' | 'graph' | 'off' }
const WIDE = 1.12, TALL = 0.68, GAP = 0.08, LOW = 1.51
const WALL_SHOWS: Monitor['shows'][][] = [
  ['art', 'code', 'art', 'art'],
  ['code', 'art', 'graph', 'art'],
  ['off', 'art', 'code', 'art'],
]
const onWall: Monitor[] = WALL_SHOWS.flatMap((row, j) => row.map((shows, i) => ({ shows, x: SCREEN.x + (i - 1.5) * (WIDE + GAP), y: LOW + (2 - j) * (TALL + GAP), z: Z + 0.3, turn: 0, w: WIDE, h: TALL, cut: 0.08 })))
/** More of them opposite the doorway, for the view from the lobby. */
const SIDE_SHOWS: Monitor['shows'][][] = [
  ['off', 'art', 'code', 'art'],
  ['art', 'code', 'art', 'off'],
  ['code', 'art', 'off', 'art'],
]
const SIDE_Z = -5.4, SIDE_LOW = 1.42
const onSide: Monitor[] = SIDE_SHOWS.flatMap((row, j) => row.map((shows, i) => ({ shows, x: X1 - 0.3, y: SIDE_LOW + (2 - j) * (TALL + GAP), z: SIDE_Z + (i - 1.5) * (WIDE + GAP), turn: -Math.PI / 2, w: WIDE, h: TALL, cut: 0.08 })))

/** The console: a desk along an arc that bends around whoever stands at it, with seven screens facing them. `half` is how far it reaches to each side. */
const DESK = { x: 0.62, z: -2.7, r: 3.05, out: 4.15, half: 1.5 }
const TOP = 0.74
const DESK_SHOWS: Monitor['shows'][] = ['art', 'graph', 'code', 'art', 'code', 'graph', 'art']
/** Its places, as angles from the middle to the right; each looks at the middle of the arc. */
const SEATS = DESK_SHOWS.map((_, i) => (i - 3) * 0.35)
const onArc = (a: number, r: number): [number, number] => [DESK.x + Math.sin(a) * r, DESK.z - Math.cos(a) * r]
const onDesk: Monitor[] = DESK_SHOWS.map((shows, i) => { const a = SEATS[i], [x, z] = onArc(a, 3.72); return { shows, x, y: TOP + 0.07, z, turn: -a, w: WIDE, h: TALL, cut: 0.08 } })
const MONITORS = [...onWall, ...onDesk, ...onSide]
export const SCREENS: Slot[] = MONITORS.filter((m) => m.shows === 'art')
export const TERMINALS = MONITORS.filter((m) => m.shows === 'code' || m.shows === 'off')

const noise = (n: number) => { const v = Math.sin(n * 91.7) * 4375.5; return v - Math.floor(v) }

/** A screen in a thin case, drawn in place. */
function screen(s: Sketch, o: Slot, inside: () => void) {
  s.at([o.x, o.y, o.z], () => {
    panel(s, o.w, o.h, o.cut, 0.07)
    inside()
  }, [0, o.turn, 0])
}
const emblem = (s: Sketch, o: Slot) => s.at([0, o.h / 2, 0.006], () => s.ring(Math.min(o.w, o.h) * 0.24, 0, 'hair', 0, Math.PI * 2, 48), [Math.PI / 2, 0, 0])

/** A graph: two curves over a base line. */
function graph(s: Sketch, o: Slot, seed: number) {
  outlineAt(s, outline(o.w, o.h, o.cut, 0.05), 0.006, 'detail')
  const x = -o.w / 2 + 0.14, w = o.w - 0.28, base = 0.15
  for (let i = 0; i < 4; i++) s.line([[x, base + i * 0.12, 0.008], [x + w, base + i * 0.12, 0.008]], 'hair')
  const curve = (k: number, high: number) => Array.from({ length: 25 }, (_, i) => V(x + (w * i) / 24, base + 0.03 + high * (0.35 + 0.4 * noise(seed + k) * Math.sin(i * 0.42 + k * 2) + (0.5 * i) / 24), 0.009))
  s.line(curve(1, 0.36), 'contour')
  s.line(curve(2, 0.17), 'detail')
}

const spin = (r: number, a: number, z = 0.012) => V(Math.cos(a) * r, Math.sin(a) * r, z)
const arc = (s: Sketch, r: number, from: number, to: number, weight: 'detail' | 'hair' | 'edge') => { const n = Math.max(6, Math.round((to - from) * 14)); s.line(Array.from({ length: n + 1 }, (_, i) => spin(r, from + ((to - from) * i) / n)), weight) }

/** Stars and the ways between them, on a panel; its middle is at 0, 0. */
function starMap(s: Sketch, w: number, h: number) {
  const stars = Array.from({ length: 15 }, (_, i): [number, number] => [((i % 5) - 2 + (noise(i + 3) - 0.5) * 0.7) * (w / 5), (Math.floor(i / 5) - 1 + (noise(i + 40) - 0.5) * 0.7) * (h / 3.2)])
  const dot = (i: number) => (i % 4 === 0 ? 0.075 : 0.035)
  for (const way of [[0, 6, 2, 8, 4], [5, 11, 7, 13, 9], [6, 7], [8, 14]]) for (let i = 0; i + 1 < way.length; i++) {
    const [ax, ay] = stars[way[i]], [bx, by] = stars[way[i + 1]], l = Math.hypot(bx - ax, by - ay), f = (dot(way[i]) + 0.05) / l, g = 1 - (dot(way[i + 1]) + 0.05) / l
    s.line([[ax + (bx - ax) * f, ay + (by - ay) * f, 0.012], [ax + (bx - ax) * g, ay + (by - ay) * g, 0.012]], 'detail')
  }
  stars.forEach(([x, y], i) => s.at([x, y, 0], () => {
    if (i === 8) s.pane('ember', new THREE.CircleGeometry(0.06, 24).translate(0, 0, 0.012))
    else s.line(Array.from({ length: 20 }, (_, k) => spin(dot(i), (k / 20) * Math.PI * 2)), i % 4 ? 'detail' : 'edge', true)
    if (i === 8 || i === 12) { arc(s, 0.17, 0.3, 2.4, 'detail'); arc(s, 0.17, 3.4, 5.5, 'detail') }
  }))
}

/** A globe of lines inside a dial, on a panel; its middle is at 0, 0. */
function globe(s: Sketch, r: number) {
  s.at([0, 0, 0], () => {
    s.line(Array.from({ length: 72 }, (_, i) => spin(r, (i / 72) * Math.PI * 2)), 'edge', true)
    for (const y of [-0.62, -0.22, 0.22, 0.62]) { const l = Math.sqrt(1 - y * y) * r; s.line(Array.from({ length: 25 }, (_, i) => { const a = Math.PI + (Math.PI * i) / 24; return V(Math.cos(a) * l, y * r + Math.sin(a) * l * 0.16, 0.012) }), 'hair') }
    // the lines from pole to pole end before they would crowd together
    for (const k of [-0.72, -0.28, 0.28, 0.72]) s.line(Array.from({ length: 25 }, (_, i) => { const a = -1.2 + (2.4 * i) / 24; return V(Math.cos(a) * r * k, Math.sin(a) * r, 0.012) }), 'hair')
  }, [0, 0, -0.32])
  for (let i = 0; i < 4; i++) arc(s, r * 1.2, i * 1.571 + 0.18, i * 1.571 + 1.36, 'detail')
  for (let i = 0; i < 48; i++) { const a = (i / 48) * Math.PI * 2; s.line([spin(r * 1.3, a), spin(r * (i % 4 ? 1.34 : 1.4), a)], 'hair') }
  s.sheet((u, v) => spin(r * (1.185 + 0.03 * v), 0.24 + u * 0.7), 16, 1, 'ember')
}

/** The control room: a console with a bow of screens, three large panels of light behind it, and the door back to the lobby. */
export function buildOffice() {
  const s = new Sketch()
  plate(s, X0, X1, Z, FRONT, 0)
  joints(s, X0, X1, Z, FRONT, 2.1)
  plate(s, X0, X1, Z, FRONT, H)
  s.at([0, 0, Z], () => {
    wall(s, X0, X1, H)
    strip(s, [X0 + 0.3, 0.16, 0.01], [X1 - 0.3, 0.16, 0.01], [0, 0.045, 0])
    for (const p of [MAP, SCREEN, GLOBE]) s.at([p.x, PANEL.y, 0.2], () => lightPanel(s, p.w, PANEL.h, 0.42, 0.14))
    const mid = PANEL.y + PANEL.h / 2
    s.at([MAP.x, mid, 0.2], () => starMap(s, MAP.w - 0.5, PANEL.h - 0.5))
    s.at([GLOBE.x, mid, 0.2], () => globe(s, 0.82))
  })
  s.at([0, 0, FRONT], () => bareWall(s, -X1, -X0, H), [0, Math.PI, 0])
  doorWall(s, X0, DOOR, Z, FRONT, H, GATES.office.shape, THICK)
  MONITORS.forEach((o, i) => screen(s, o, () => (o.shows === 'art' ? emblem(s, o) : o.shows === 'graph' ? graph(s, o, i * 3.7) : undefined)))
  // light in the floor on both sides of the way in
  for (const k of [-1, 1]) strip(s, [X0 + 0.5, 0.006, DOOR + k * 3.6], [X0 + 2.2, 0.006, DOOR + k * 3.3], [0, 0, 0.04])

  s.at([DESK.x, 0, DESK.z], () => {
    const { r, out, half } = DESK
    const band = (r0: number, r1: number, by: number) => arcBand(r0, r1, Math.PI - by, Math.PI + by, 64)
    slab(s, band(r + 0.3, out - 0.24, half - 0.06), 0, TOP - 0.07, 'edge')
    slab(s, band(r, out, half), TOP - 0.07, TOP, 'contour')
    // light set into the top, just inside its edge
    flat(s, TOP + 0.004, () => lightLoop(s, band(r, out, half), -0.13, 0.03, 0))
    for (const a of [SEATS[1], SEATS[3], SEATS[5]]) s.at([Math.sin(a) * 3.36, TOP + 0.015, -Math.cos(a) * 3.36], () => s.box(0.52, 0.03, 0.17, { weight: 'edge' }), [0, -a, 0])
  })
  for (const o of onDesk) s.at([o.x, TOP, o.z], () => {
    s.drum(0.15, 0.15, 0.024, { weight: 'edge', sides: 32 })
    s.at([0, 0.1, -0.1], () => s.box(0.07, 0.18, 0.05, { weight: 'edge' }))
  }, [0, o.turn, 0])

  // opposite the doorway, for the view from the lobby: the same screens on a panel, and racks beside it
  s.at([X1, 0, (Z + FRONT) / 2], () => {
    const long = (FRONT - Z) / 2, off = SIDE_Z - (Z + FRONT) / 2
    wall(s, -long, long, H)
    s.at([off, SIDE_LOW - 0.28, 0.2], () => lightPanel(s, 5.44, 2.76, 0.42, 0.14))
    for (const [i, x] of [off - 3.7, off + 3.6, off + 5].entries()) s.at([x, 0, 0.3], () => {
      s.at([0, 1.55, 0], () => s.box(1.3, 3.1, 0.6, { weight: 'contour' }))
      for (let r = 0; r < 9; r++) {
        s.line([[-0.55, 0.3 + r * 0.3, 0.304], [0.55, 0.3 + r * 0.3, 0.304]], 'hair')
        if (noise(i * 9 + r) > 0.55) { const a = -0.5 + noise(r + i * 3) * 0.6; s.sheet((u, v) => V(a + u * 0.18, 0.42 + r * 0.3 + v * 0.035, 0.305), 1, 1, 'ember') }
      }
    })
  }, [0, -Math.PI / 2, 0])

  // a canopy of light over the console, bent like it
  s.at([DESK.x, 0, DESK.z], () => canopy(s, arcBand(2.7, 4.5, Math.PI - DESK.half, Math.PI + DESK.half, 64), H - 0.36))
  return s.build()
}
