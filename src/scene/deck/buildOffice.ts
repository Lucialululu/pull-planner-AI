import * as THREE from 'three'
import { Sketch } from '../lines/Sketch'
import { exitDoor, exitShape, joints, outline, outlineAt, panel, plate, strip, wall, type Slot } from './parts'
import { ROOMS } from './rooms'

const X0 = -8, X1 = 5.2, Z = -9.4, H = 4.22, IN = -0.52
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)

/** All screens have the same size. What each one shows: a character, code, a graph, or nothing because it is off. */
export type Monitor = Slot & { shows: 'art' | 'code' | 'graph' | 'off' }
const WIDE = 1.12, TALL = 0.68, GAP = 0.08, LOW = 1.66, WALL_X = -2.35
const WALL_SHOWS: Monitor['shows'][][] = [
  ['art', 'code', 'art', 'off', 'art'],
  ['code', 'art', 'graph', 'art', 'code'],
  ['off', 'art', 'code', 'art', 'art'],
]
const onWall: Monitor[] = WALL_SHOWS.flatMap((row, j) => row.map((shows, i) => ({ shows, x: WALL_X + (i - 2) * (WIDE + GAP), y: LOW + (2 - j) * (TALL + GAP), z: Z + 0.42, turn: 0, w: WIDE, h: TALL, cut: 0.08 })))

/** Desks with two screens each: place, turn, width. */
const DESKS: { at: [number, number]; turn: number; w: number; shows: Monitor['shows'][] }[] = [
  { at: [-4.35, -4.9], turn: 0.2, w: 2.75, shows: ['code', 'art'] },
  { at: [-1.35, -5.2], turn: 0, w: 2.75, shows: ['graph', 'code'] },
]
const TOP = 0.74
const onDesk: Monitor[] = DESKS.flatMap((d) => d.shows.map((shows, i) => {
  const x = i ? 0.62 : -0.62, z = -0.1, c = Math.cos(d.turn), n = Math.sin(d.turn)
  return { shows, x: d.at[0] + x * c + z * n, y: TOP + 0.2, z: d.at[1] - x * n + z * c, turn: d.turn + (i ? -0.12 : 0.12), w: WIDE, h: TALL, cut: 0.08 }
}))
const MONITORS = [...onWall, ...onDesk]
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

/** The office: a wall of equal screens, two desks, racks along the sides and the door back to the lobby. */
export function buildOffice() {
  const s = new Sketch()
  plate(s, X0, X1, Z, 0, 0)
  joints(s, X0, X1, Z, 0, 1.6)
  plate(s, X0, X1, Z, 0, H)
  const door = ROOMS[2].exit.at[0]
  s.at([0, 0, Z], () => {
    wall(s, X0, X1, H, { door: exitShape(door) })
    s.at([door, 0, 0], () => exitDoor(s))
    strip(s, [X0 + 1.2, 0.16, 0.01], [door - 1.25, 0.16, 0.01], [0, 0.045, 0])
  })
  // the rails that carry the screens on the wall
  const half = 2.5 * WIDE + 2 * GAP
  for (const x of [-1.8, 0, 1.8]) s.at([WALL_X + x, H / 2, Z + 0.2], () => s.box(0.1, H - 0.02, 0.12, { weight: 'edge' }))
  for (const j of [0, 1, 2]) s.at([WALL_X, LOW + j * (TALL + GAP) + TALL / 2, Z + 0.3], () => s.box(half * 2 - 0.3, 0.07, 0.06, { weight: 'edge' }))
  MONITORS.forEach((o, i) => screen(s, o, () => (o.shows === 'art' ? emblem(s, o) : o.shows === 'graph' ? graph(s, o, i * 3.7) : undefined)))
  // light in the floor that leads to the door
  for (const k of [-0.95, 0.95]) strip(s, [door + k - 0.02, 0.006, Z + 0.4], [door + k * 1.25 - 0.02, 0.006, -1.2], [0.04, 0, 0])

  DESKS.forEach((d, k) => s.at([d.at[0], 0, d.at[1]], () => {
    const w = d.w / 2
    // the top is one slab, bent a little towards whoever works here
    const bend = (x: number) => 0.12 * (x / w) ** 2
    s.loft([-1, -0.5, 0, 0.5, 1].map((t) => [[0.42, TOP - 0.06], [0.42, TOP], [-0.42, TOP], [-0.42, TOP - 0.06]].map(([z, y]) => V(t * w, y, z + bend(t * w)))), { weight: 'contour', crease: 16 })
    for (const x of [-w + 0.36, w - 0.36]) s.at([x, (TOP - 0.06) / 2, 0.08], () => s.box(0.46, TOP - 0.06, 0.6, { weight: 'edge' }))
    s.at([0, 0.46, -0.24], () => s.box(d.w - 1.2, 0.44, 0.04, { weight: 'edge' }))
    strip(s, [-w + 0.75, TOP - 0.13, -0.21], [w - 0.75, TOP - 0.13, -0.21], [0, 0.035, 0])
    // a keyboard
    s.at([k ? -0.1 : 0.1, TOP + 0.015, 0.24], () => s.box(0.56, 0.03, 0.18, { weight: 'edge' }))
  }, [0, d.turn, 0]))
  for (const o of onDesk) s.at([o.x, TOP, o.z], () => {
    s.at([0, 0.012, -0.1], () => s.box(0.34, 0.024, 0.24, { weight: 'edge' }))
    s.at([0, 0.18, -0.13], () => s.box(0.07, 0.36, 0.05, { weight: 'edge' }))
  }, [0, o.turn, 0])

  // racks along both sides
  for (const [x, turn] of [[X0, Math.PI / 2], [X1, -Math.PI / 2]] as const) s.at([x, 0, (Z + IN) / 2], () => {
    wall(s, (Z - IN) / 2, (IN - Z) / 2, H)
    for (let i = 0; i < 6; i++) s.at([-3.6 + i * 1.44, 0, 0.3], () => {
      s.at([0, 1.55, 0], () => s.box(1.3, 3.1, 0.6, { weight: 'contour' }))
      for (let r = 0; r < 9; r++) {
        s.line([[-0.55, 0.3 + r * 0.3, 0.304], [0.55, 0.3 + r * 0.3, 0.304]], 'hair')
        if (noise(i * 9 + r + x) > 0.55) { const a = -0.5 + noise(r + i * 3) * 0.6; s.sheet((u, v) => V(a + u * 0.18, 0.42 + r * 0.3 + v * 0.035, 0.305), 1, 1, 'ember') }
      }
    })
  }, [0, turn, 0])
  // long lights in the ceiling, running back into the room
  for (const x of [-4.9, -1.6, 1.7]) {
    s.at([x, H - 0.06, Z / 2], () => s.box(0.34, 0.12, -Z - 1.4, { weight: 'edge' }))
    s.pane('ember', new THREE.PlaneGeometry(0.1, -Z - 1.7).rotateX(Math.PI / 2).translate(x, H - 0.125, Z / 2))
  }
  return s.build()
}
