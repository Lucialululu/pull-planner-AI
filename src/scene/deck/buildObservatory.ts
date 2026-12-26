import * as THREE from 'three'
import { Body } from '../lines/Body'
import { Sketch } from '../lines/Sketch'
import { blinking, orrery, type Mover } from '../retro/movers'
import { blades, bush, crate, dice, mug, palm, pot, pouf, rug, vine } from '../retro/props'
import { cable, paper, scattered, tapes } from '../retro/things'
import { BRICK, CREAM, DARK, FRAME, INK, PALE, PLUM, RUST, SAND, SHELL, TEAL, TRIM, WINE } from '../retro/tones'
import { arcBand, archway, flat, frame, lightLoop, shapeOf, slab } from './parts'
import { GATES } from './rooms'

const V = (x: number, y: number, z = 0) => new THREE.Vector3(x, y, z)
const HULL = '#5a4654', GROUND = '#5f4a54'
const PIVOT = V(1.75, 2.52, -0.35)
const AIM = V(-0.62, 0.34, -0.6).normalize()

/** A flat hoop with slanted edges, around the y axis. */
function hoop(s: Sketch, r: number, wide: number, thick: number) {
  s.lathe([[r - thick, -wide * 0.6], [r - thick * 0.4, -wide], [r, -wide * 0.6], [r, wide * 0.6], [r - thick * 0.4, wide], [r - thick, wide * 0.6], [r - thick, -wide * 0.6]], { sides: 22 })
}

function telescope(s: Sketch) {
  const yaw = Math.atan2(AIM.x, AIM.z)
  // low stage with a ring of light set into it, on a wide carpet
  s.at([PIVOT.x, 0, PIVOT.z], () => {
    rug(s, [[2.72, SAND], [2.58, WINE], [2.4, BRICK]], 18)
    s.paint('tile', '#8a6f70', () => s.lathe([[2.12, 0], [2.02, 0.14], [0, 0.14]], { sides: 18 }))
    s.pane('ember', new THREE.RingGeometry(1.7, 1.77, 18).rotateX(-Math.PI / 2).translate(0, 0.15, 0))
  })
  // plinth and the standing ring
  s.at([PIVOT.x, 0, PIVOT.z], () => {
    const foot = new Body([0.62, 0.45, -0.45, -0.62].map((z) => {
      const k = Math.abs(z) > 0.5 ? 0.86 : 1
      return { z, ring: [[0.84 * k, 0.8], [1.08 * k, 0.14], [-1.08 * k, 0.14], [-0.84 * k, 0.8]] }
    }))
    s.paint('panel', SHELL, () => foot.draw(s, {}))
    foot.pane(s, 'ember', 0.3, -0.3, 0.6, 0.7, null)
    s.at([0, PIVOT.y, 0], () => s.paint('metal', FRAME, () => hoop(s, 1.88, 0.11, 0.17)), [Math.PI / 2, 0, 0])
  }, [0, yaw, 0])

  // the tube and the inner ring turn together; built along +z
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.asin(AIM.y), yaw, 0, 'YXZ'))
  s.with(new THREE.Matrix4().compose(PIVOT, q, V(1, 1, 1)), () => {
    const ring = (w: number, h = w): [number, number][] => [[w * 0.5, h], [w, h * 0.5], [w, -h * 0.5], [w * 0.5, -h], [-w * 0.5, -h], [-w, -h * 0.5], [-w, h * 0.5], [-w * 0.5, h]]
    const tube = (hex: string, z: [number, number][]) => { const b = new Body(z.map(([at, w]) => ({ z: at, ring: ring(w) }))); s.paint('metal', hex, () => b.draw(s, {})); return b }
    const front = tube(PALE, [[2.36, 0.44], [0.62, 0.4]])
    tube(RUST, [[2.5, 0.42], [2.36, 0.48], [2.1, 0.47], [2.08, 0.4]])
    const middle = tube(TRIM, [[0.75, 0.42], [0.5, 0.54], [-0.5, 0.54], [-0.8, 0.4]])
    tube(PALE, [[-0.7, 0.36], [-1.75, 0.3], [-2.05, 0.16]])
    for (const u of [0, 2, 4, 6]) front.pane(s, 'ember', 1.8, 1.35, u + 0.36, u + 0.64, null)
    s.paint('metal', DARK, () => { for (const u of [1, 3, 5, 7]) middle.plate(s, [[0.36, u + 0.16], [0.36, u + 0.84], [-0.36, u + 0.84], [-0.36, u + 0.16]], 0.04) })
    // two blades that shade the lens
    s.paint('metal', TRIM, () => {
      for (const y of [1, -1]) new Body([[2.44, 0.3, 0.27], [2.8, 0.34, 0.25], [3.35, 0.31, 0.11]].map(([z, h, w]) => ({ z, ring: [[w, h - 0.05], [w * 0.6, h + 0.06], [-w * 0.6, h + 0.06], [-w, h - 0.05]].map(([a, b]) => [a * y, b * y] as [number, number]) }))).draw(s, {})
    })
    s.paint('plain', INK, () => s.solid(new THREE.CircleGeometry(0.33, 8).translate(0, 0, 2.51)))
    s.pane('ember', new THREE.CircleGeometry(0.12, 6).translate(0, 0, 2.53))
    // inner ring and the pins that carry it
    s.at([0, 0, 0], () => s.paint('metal', '#b0764c', () => hoop(s, 1.2, 0.08, 0.12)), [Math.PI / 2, 0, 0])
    s.paint('metal', FRAME, () => {
      for (const x of [1, -1]) { s.bar([0.5 * x, 0, 0], [0.64 * x, 0, 0], 0.17, { sides: 7 }); s.bar([0.62 * x, 0, 0], [1.74 * x, 0, 0], 0.055, { sides: 5 }) }
      s.bar([0, 0, -2.05], [0, 0, -2.3], 0.1, { sides: 7 })
    })
    s.paint('metal', DARK, () => s.bar([0, 0, -2.28], [0, 0, -2.42], 0.15, { sides: 7 }))
  })
}

const R = 9, FAR = -9.6, SIDES = 20
/** The dome, from the low wall to its cap: radius and height. */
const DOME: [number, number][] = [[R, 1.05], [R * 0.985, 2.7], [R * 0.9, 4.5], [R * 0.7, 6.2], [R * 0.4, 7.3], [1.1, 7.7]]
/** The glass lies a little outside the ribs that carry it. */
const OUT = DOME.map(([r, y], j): [number, number] => [r + 0.35, y + (j ? 0.06 * j : -0.1)])
const spot = (i: number, r: number, y: number) => { const a = ((i + 0.5) / SIDES) * Math.PI * 2; return V(Math.sin(a) * r, y, FAR + Math.cos(a) * r) }
/** Draws `fn` at an angle and distance as seen from the middle of the room, facing it. */
const about = (s: Sketch, a: number, r: number, fn: () => void, y = 0) => s.at([Math.sin(a) * r, y, FAR + Math.cos(a) * r], fn, [0, a + Math.PI, 0])

/** A long desk that follows the wall, with light and displays set into its top. */
const CONSOLE = [1.2, 2.42] as const, TOP = 0.7
function console_(s: Sketch) {
  s.at([0, 0, FAR], () => {
    s.paint('ribs', TRIM, () => slab(s, arcBand(6.5, 7.35, CONSOLE[0] + 0.03, CONSOLE[1] - 0.03, 9), 0, TOP - 0.1))
    const top = arcBand(6.3, 7.55, ...CONSOLE, 9)
    s.paint('plain', SHELL, () => slab(s, top, TOP - 0.12, TOP))
    flat(s, TOP + 0.006, () => lightLoop(s, top, -0.17, 0.05, 0))
  })
  // displays that lean towards whoever stands there, each with something else on it
  for (const [i, a] of [1.42, 1.66, 2.02].entries()) about(s, a, 7.1, () => {
    s.paint('plain', '#7a6a72', () => s.at([0, 0.2, -0.05], () => s.box(1.05, 0.62, 0.08), [-0.35, 0, 0]))
    s.at([0, 0.21, 0], () => paper(s, 0.92, 0.5, (['plot', 'planet', 'hills'] as const)[i], 4 + i * 3, '#1d151d', true), [-0.35, 0, 0])
  }, TOP)
  about(s, 1.86, 6.65, () => { mug(s, [0, 0, 0], RUST); scattered(s, [[0.4, 0.1, 0.4, 'planet'], [0.6, 0, -0.3, 'text']], 0.014) }, TOP)
  about(s, 2.24, 6.9, () => tapes(s, [0, 0, 0], 5, 31), TOP)
  about(s, 1.27, 6.8, () => { pot(s, 0.15, 0.2, SAND, 6); s.at([0, 0.16, 0], () => bush(s, 0.5, 36, 8)) }, TOP)
}

/** The greenhouse along the wall: a trough full of green, and what has outgrown it. */
function garden(s: Sketch) {
  const d = dice(41)
  s.at([0, 0, FAR], () => {
    for (const [a, b] of [[0.72, 2.2], [2.34, 3.75]] as const) {
      s.paint('panel', SHELL, () => slab(s, arcBand(7.8, 8.55, a, b, 10, 2), 0, 0.66))
      s.paint('plain', '#2a1712', () => slab(s, arcBand(7.9, 8.45, a + 0.012, b - 0.012, 10, 2), 0.6, 0.68))
    }
  })
  for (let a = 0.8; a < 3.72; a += d(0.1, 0.17)) {
    if (a > 2.17 && a < 2.38) continue
    const size = d(0.7, 1.15), kind = d(), seed = Math.round(a * 100)
    about(s, a, 8.12, () => (kind > 0.45 ? bush(s, size, seed, 8) : kind > 0.12 ? blades(s, size * 1.35, seed, 8) : bush(s, size * 0.8, seed, 9, ['#a4553a', '#b8743e', '#7f9b48'])), 0.62)
  }
  // trees stand free, none beside its like
  for (const [a, r, high, seed, hex] of [[2.62, 7.2, 2.9, 71, '#7a5344'], [0.93, 7.1, 1.9, 74, SHELL], [3.32, 7, 3.4, 77, SHELL]] as const) about(s, a, r, () => { pot(s, 0.56, 0.68, hex); s.at([0, 0.6, 0], () => { palm(s, high, seed, 10, 1.65); bush(s, 0.75, seed + 1, 6) }) })
  about(s, 2.86, 6.7, () => { pot(s, 0.3, 0.42, SAND, 7); s.at([0, 0.35, 0], () => blades(s, 1.1, 78, 8)) })
  // strands that climbed up along the ribs
  for (const [i, j, long] of [[4, 3, 1.5], [7, 3, 1.3], [9, 3, 2.1], [10, 3, 1]]) { const q = spot(i, DOME[j][0] - 0.3, DOME[j][1] - 0.12); s.at([q.x, q.y, q.z], () => vine(s, long, 300 + i * 7 + j)) }
}

/** The room of the telescope: a round floor under a dome of glass, half observatory and half greenhouse. */
export function buildUpcoming() {
  const s = new Sketch()
  // the lock of the doorway stands in these three sections, up to the fourth row of the glass
  const lock = (i: number) => i === 0 || i >= SIDES - 2
  s.paint('tile', GROUND, () => {
    s.solid(new THREE.CircleGeometry(R, SIDES, Math.PI / SIDES).rotateX(-Math.PI / 2).translate(0, 0, FAR))
    s.solid(new THREE.PlaneGeometry(6.6, 1.6).rotateX(-Math.PI / 2).translate(0, -0.004, -0.8))
  })
  for (let i = 0; i < SIDES; i++) {
    const side = (a: [number, number], b: [number, number]) => (u: number, v: number) => spot(i, a[0], a[1]).lerp(spot(i + 1, a[0], a[1]), u).lerp(spot(i, b[0], b[1]).lerp(spot(i + 1, b[0], b[1]), u), v)
    // the low wall leans out, with a sill and a strip of light under it
    if (!lock(i)) {
      s.paint('panel', HULL, () => s.sheet(side([R - 0.35, 0], [R - 0.05, 0.9]), 1, 1))
      s.paint('metal', FRAME, () => s.sheet(side([R - 0.42, 0.9], DOME[0]), 1, 1))
      s.sheet((u, v) => side([R - 0.262, 0.3], [R - 0.248, 0.36])(0.06 + u * 0.88, v), 3, 1, 'ember')
    }
    for (let j = lock(i) ? 3 : 0; j + 1 < DOME.length; j++) s.sheet(side(OUT[j], OUT[j + 1]), 1, 1, 'glass')
  }
  // ribs carry the glass; between the wide ones run bars from rib to rib
  for (let i = 0; i < SIDES; i++) {
    const from = lock(i) && lock((i + SIDES - 1) % SIDES) ? 3 : 0
    const wide = i % 2 ? 0.055 : 0.1, deep = i % 2 ? 0.12 : 0.26
    const a = ((i + 0.5) / SIDES) * Math.PI * 2, across = V(Math.cos(a), 0, -Math.sin(a))
    s.paint('metal', i % 2 ? '#75605f' : TRIM, () => s.loft(DOME.slice(from).map(([r, y], k) => {
      const j = k + from
      const [pr, py] = DOME[Math.max(0, j - 1)], [nr, ny] = DOME[Math.min(DOME.length - 1, j + 1)]
      const inward = new THREE.Vector2(-(ny - py), nr - pr).normalize()
      const p = (w: number, d: number) => spot(i, r + inward.x * d, y + inward.y * d).addScaledVector(across, w)
      return [p(-wide, 0), p(-wide, deep), p(wide, deep), p(wide, 0)]
    })))
    if (!lock(i)) s.paint('metal', '#75605f', () => { const [r, y] = DOME[2]; s.bar(spot(i, r - 0.04, y).toArray(), spot(i + 1, r - 0.04, y).toArray(), 0.05, { sides: 4 }) })
  }
  s.at([0, 7.5, FAR], () => s.paint('metal', TRIM, () => s.lathe([[1.24, 0.24], [1.24, -0.04], [0.8, -0.16], [0.8, 0.2]], { sides: SIDES })))
  s.pane('glass', new THREE.CircleGeometry(1.2, SIDES).rotateX(Math.PI / 2).translate(0, 7.95, FAR))
  // turned so that it shows its side both to the lobby and to whoever stands in here
  const size = 1.3, turn = -1.65, c = Math.cos(turn), n = Math.sin(turn)
  s.at([1.6 - (PIVOT.x * c + PIVOT.z * n) * size, 0, FAR - 1 - (PIVOT.z * c - PIVOT.x * n) * size], () => telescope(s), [0, turn, 0], size)
  console_(s)
  garden(s)

  // the stand of the planets
  s.at(MODEL, () => {
    s.paint('plain', SHELL, () => s.lathe([[0.62, 0], [0.5, 0.12], [0.2, 0.2], [0.16, 0.72], [0.3, 0.82], [0.3, 0.9], [0.001, 0.9]], { sides: 9 }))
    s.pane('ember', new THREE.CylinderGeometry(0.31, 0.31, 0.04, 9, 1, true).translate(0, 0.86, 0))
    s.paint('metal', TRIM, () => s.bar([0, 0.88, 0], [0, 2.2, 0], 0.045, { sides: 5 }))
  })
  // things that wait to be unpacked, and a place to lie down and look up
  crate(s, [4.7, 0, -6.6], [1.1, 0.8, 0.9], -0.5, '#8a6248')
  crate(s, [4.75, 0.8, -6.65], [0.7, 0.5, 0.6], -0.15, '#4f706b')
  crate(s, [5.6, 0, -7.2], [0.7, 0.55, 0.7], 0.3, '#7a4a58')
  s.at([-1.6, 0.02, -12.5], () => {
    pouf(s, [0, 0, 0], 0.46, PLUM)
    pouf(s, [0.45, 0, -1.1], 0.38, TEAL)
    scattered(s, [[0.95, -0.1, 0.8, 'planet'], [1.2, -0.5, 0.2, 'text']], 0.02)
    mug(s, [0.75, 0, 0.35], CREAM)
  })
  cable(s, [[2.2, 0.04, -12.6], [2.9, 0.03, -13.7], [2.5, 0.03, -14.6], [3.2, 0.03, -15.3], [3.5, 0.5, -15.2]], '#2a1a1e', 0.035)

  // the doorway: a lock that carries the opening from the lobby through the dome
  const face = -4.5, outer = archway(8.4, 7, 2.9, 4), arch = GATES.upcoming.shape
  s.at([0, 0, face], () => {
    s.paint('panel', HULL, () => {
      // around the opening, from its lower left corner over the top to its lower right one
      s.solid(new THREE.ShapeGeometry(shapeOf([...outer, ...[...arch].reverse()])))
      for (let i = 0; i + 1 < outer.length; i++) {
        const [ax, ay] = outer[i], [bx, by] = outer[i + 1]
        s.sheet((u, v) => V(ax + (bx - ax) * u, ay + (by - ay) * u, (face + 0.6) * v), 1, 1)
      }
    })
    s.paint('metal', FRAME, () => frame(s, arch, -face - 0.6, { standing: false, wide: 0.4, out: 0.24 }))
  }, [0, Math.PI, 0])
  return s.build()
}

const MODEL: [number, number, number] = [0.1, 0, -14.6]
export const upcomingMovers = (): Mover[] => [
  ...orrery([MODEL[0], 2.3, MODEL[2]]),
  ...[[2.9, 1.8, 0], [4.1, 1.5, 1.2]].map(([every, on, from], i) => blinking((s) => { for (let k = i; k < 9; k += 2) about(s, 1.3 + k * 0.115, 6.42, () => s.pane('ember', new THREE.PlaneGeometry(0.09, 0.09).rotateX(-Math.PI / 2)), TOP + 0.012) }, every, on, from)),
]
