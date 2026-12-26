import * as THREE from 'three'
import { Sketch } from '../lines/Sketch'
import { cat, type Mover } from '../retro/movers'
import { blades, bush, crate, cushion, dice, mug, palm, pot, pouf, rug, runner, vine } from '../retro/props'
import { bookRow, books, cable, lights, paper, pin, scattered } from '../retro/things'
import { BRICK, CREAM, DARK, FRAME, INK, MUSTARD, PALE, PINE, PLUM, RUST, SAND, SHELL, TAN, TEAL, WINE } from '../retro/tones'
import { canopy, disc, doorWall, moved, plate, porthole, rounded, screenCase, slab, strip, wall, type Slot } from './parts'
import { GATES, LEFT_DOOR, THICK } from './rooms'

const HULL = '#6a4a50', GROUND = '#6b5046'
const { x: X0, z: DOOR } = LEFT_DOOR.quarters, X1 = 5.6, Z = -9, FRONT = 1.2, H = 3.85
const SEAT = -2.5, BED = 1.8, TABLE = { x: 4.9, z: -6.4 }
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)

/** My characters: three posters of one size above the bed. */
export const QUARTERS: Slot[] = [-1.55, 0, 1.55].map((x) => ({ x: BED + x, y: 1.36, z: Z + 0.16, turn: 0, w: 1.36, h: 1.74, cut: 0.16 }))

/** The bed hovers over a strip of light. Nobody has made it. */
function bed(s: Sketch) {
  const about = (w: number, d: number, r: number, x = 0) => moved(rounded(w, d, r, 2), x, -d / 2)
  s.at([BED, 0, Z + 1.12], () => {
    s.paint('ribs', DARK, () => slab(s, about(3.4, 1.2, 0.3), 0, 0.3))
    s.pane('ember', new THREE.PlaneGeometry(2.6, 0.07).translate(0, 0.14, 0.606))
    s.paint('plain', SHELL, () => slab(s, about(4.3, 1.76, 0.36), 0.28, 0.44))
    s.paint('cloth', PALE, () => slab(s, about(4.1, 1.6, 0.3), 0.44, 0.64))
    // the blanket lies askew, in folds, and slides over the edge
    const d = dice(12), fold = Array.from({ length: 80 }, () => d(-0.05, 0.07))
    s.at([0.62, 0, 0], () => {
      const at = (u: number, v: number) => {
        const i = Math.round(u * 7), j = Math.round(v * 6), over = Math.max(0, v - 0.66) / 0.34
        const x = (u - 0.5) * 2.5 + 0.22 * v * (1 - u) + 0.12 * Math.sin(v * 5)
        return V(x, 0.72 + fold[j * 8 + i] + (u > 0.02 && u < 0.98 ? 0.03 : -0.05) - over * (0.44 + 0.13 * Math.sin(u * 7)), -0.72 + Math.min(v, 0.7) * 2.34 + over * 0.12)
      }
      s.paint('cloth', '#3f6f6b', () => s.sheet(at, 7, 6))
      // its other side, turned back at the top
      s.paint('cloth', MUSTARD, () => s.sheet((u, v) => at(u * 0.16, v * 0.72).add(V(0.02 - 0.05 * v, 0.055, 0)), 1, 4))
    }, [0, -0.09, 0])
    s.at([-1.55, 0.74, -0.3], () => s.paint('cloth', CREAM, () => s.solid(new THREE.OctahedronGeometry(0.5, 1), {})), [0.25, 0.2, -0.12], [0.72, 0.36, 1])
    s.at([-1.3, 0.8, 0.28], () => s.paint('cloth', '#c98a7a', () => s.solid(new THREE.OctahedronGeometry(0.44, 1), {})), [0.1, -0.5, 0.1], [0.7, 0.36, 1])
  })
  // what lies on it: a book left open, and a small game console
  s.at([BED - 0.5, 0.72, Z + 1.45], () => { for (const k of [-1, 1]) s.at([k * 0.13, 0, 0], () => s.paint('plain', k < 0 ? CREAM : PALE, () => s.box(0.26, 0.03, 0.36)), [0, 0, k * 0.16]) }, [0, 0.5, 0])
}

/** A small game console with its own screen, and a controller on a wire. */
function game(s: Sketch) {
  s.paint('plain', '#6d5f78', () => { s.at([0, 0.09, 0], () => s.box(0.5, 0.18, 0.4)); s.at([0, 0.4, -0.08], () => s.box(0.56, 0.46, 0.3)) })
  s.paint('light', '#1c2a2c', () => s.at([0, 0.42, 0.075], () => s.box(0.44, 0.33, 0.012)))
  // the little world on it
  s.paint('light', '#6fae9f', () => { for (const [x, y, w] of [[-0.12, 0.31, 0.16], [0.1, 0.36, 0.12]]) s.at([x, y, 0.09], () => s.box(w, 0.045, 0.01)) })
  s.paint('light', MUSTARD, () => s.at([-0.12, 0.38, 0.09], () => s.box(0.05, 0.08, 0.01)))
  s.pane('ember', new THREE.CircleGeometry(0.045, 6).translate(0.12, 0.5, 0.09))
  s.paint('plain', SHELL, () => s.at([0.3, 0.03, 0.62], () => s.box(0.3, 0.06, 0.16), [0, 0.5, 0]))
  cable(s, [[0.1, 0.06, 0.2], [0.02, 0.02, 0.4], [0.2, 0.02, 0.62]], INK, 0.018)
}

/** My room: an unmade bed, three posters above it, a round window with a seat, books, plants and a robot. */
export function buildQuarters() {
  const s = new Sketch()
  s.paint('tile', GROUND, () => plate(s, X0, X1, Z, FRONT, 0))
  s.paint('ceiling', DARK, () => plate(s, X0, X1, Z, FRONT, H))
  const window_ = disc(1.1, 14)
  s.at([0, 0, Z], () => {
    s.paint('panel', HULL, () => wall(s, X0, X1, H, { hole: moved(window_, SEAT, 1.96) }))
    s.at([SEAT, 1.96, 0], () => s.paint('metal', FRAME, () => porthole(s, window_, 0.4)))
    strip(s, [X0 + 0.3, 0.16, 0.01], [X1 - 0.3, 0.16, 0.01], [0, 0.06, 0])
    // lamps on a wire, hung up in a hurry
    lights(s, [[-4.15, 3.4, 0.1], [-2.3, 3.74, 0.1], [-0.6, 3.5, 0.1], [1.35, 3.66, 0.1], [3.5, 3.4, 0.1], [5.5, 3.72, 0.1]], 0.16)
    // small pictures beside the posters
    for (const [x, y, w, h, turn, kind, hex] of [[-0.75, 2.75, 0.4, 0.5, 0.1, 'planet', PALE], [-0.98, 1.05, 0.34, 0.34, -0.12, 'note', MUSTARD], [4.5, 2.5, 0.52, 0.42, -0.08, 'hills', PALE], [4.72, 1.95, 0.4, 0.5, 0.1, 'text', CREAM]] as const) s.at([x, y, 0.05], () => { paper(s, w, h, kind, Math.round(x * 10) + 50, hex); pin(s, 0, h / 2 - 0.05, 0.05) }, [0, 0, turn])
  })
  s.at([0, 0, FRONT], () => s.paint('panel', HULL, () => wall(s, -X1, -X0, H)), [0, Math.PI, 0])
  doorWall(s, X0, DOOR, Z, FRONT, H, GATES.quarters.shape, THICK, HULL)
  for (const slot of QUARTERS) screenCase(s, slot, SHELL)
  bed(s)

  // opposite the doorway: a wardrobe of four doors, one of them ajar, and a low cabinet
  s.at([X1, 0, (Z + FRONT) / 2], () => {
    s.paint('panel', HULL, () => wall(s, (Z - FRONT) / 2, (FRONT - Z) / 2, H))
    s.at([2.52, 0, 0.36], () => {
      s.paint('plain', '#8d7a72', () => s.at([0, 1.45, 0], () => s.box(4.2, 2.9, 0.7)))
      // something hangs over the door that no longer closes
      s.paint('plain', INK, () => s.at([-0.52, 1.45, 0.355], () => s.box(0.96, 2.66, 0.012)))
      s.paint('cloth', TEAL, () => s.at([-0.3, 2.2, 0.5], () => s.box(0.34, 1.3, 0.08), [0, -0.16, 0.05]))
      for (let i = 0; i < 4; i++) s.at([-2.05 + i * 1.05, 1.45, 0.37], () => s.at([0.48, 0, 0.02], () => {
        s.paint('panel', SHELL, () => s.box(0.96, 2.66, 0.05))
        s.pane('ember', new THREE.PlaneGeometry(0.05, 0.5).translate(-0.38, 0, 0.032))
      }), [0, i === 1 ? -0.18 : 0, 0])
      crate(s, [-1.4, 2.9, 0], [0.9, 0.4, 0.55], 0.1, '#8a6248')
      crate(s, [0.5, 2.9, 0], [0.7, 0.5, 0.5], -0.2, '#4f706b')
    })
    s.at([-0.75, 0, 0.32], () => {
      s.paint('plain', SHELL, () => s.at([0, 0.35, 0], () => s.box(1.7, 0.52, 0.6)))
      strip(s, [-0.7, 0.34, 0.31], [0.7, 0.34, 0.31], [0, 0.05, 0])
      s.at([-0.5, 0.61, 0], () => { pot(s, 0.2, 0.26, '#a3563c', 7); s.at([0, 0.21, 0], () => bush(s, 0.75, 81, 10)) })
      s.at([0.2, 0.61, 0.02], () => game(s), [0, 0.12, 0])
      books(s, [0.66, 0.61, 0], 5, 83)
    })
    // a shelf over it
    s.at([-0.6, 1.95, 0.17], () => {
      s.paint('metal', FRAME, () => s.box(2, 0.07, 0.34))
      bookRow(s, [-0.9, 0.035, 0], 8, 84)
      mug(s, [0.1, 0.035, 0], TEAL)
      s.at([0.62, 0.035, 0], () => { pot(s, 0.14, 0.18, TAN, 6); s.at([0, 0.14, 0], () => blades(s, 0.4, 85, 6)); s.at([0.08, 0.14, 0.12], () => vine(s, 0.9, 86)) })
    })
  }, [0, -Math.PI / 2, 0])

  // a seat under the window
  s.at([SEAT, 0, Z + 0.52], () => {
    s.paint('ribs', SHELL, () => slab(s, moved(rounded(2.3, 0.86, 0.24, 2), 0, -0.43), 0, 0.4))
    s.paint('cloth', RUST, () => slab(s, moved(rounded(2.16, 0.76, 0.2, 2), 0, -0.38), 0.4, 0.5))
    cushion(s, [-0.78, 0.48, -0.1], 0.5, MUSTARD, 0.5)
    cushion(s, [-0.42, 0.48, -0.16], -0.2, '#5f8f88', 0.44)
    books(s, [0.8, 0.5, 0.05], 3, 87)
    mug(s, [0.45, 0.5, 0.18], CREAM)
  })
  // a small table with a lamp over it
  s.at([TABLE.x, 0, TABLE.z], () => {
    s.paint('plain', SHELL, () => s.lathe([[0.28, 0], [0.06, 0.07], [0.06, 0.62], [0.38, 0.66], [0.38, 0.72], [0.001, 0.72]], { sides: 8 }))
    books(s, [-0.04, 0.72, 0], 2, 88)
    mug(s, [0.2, 0.72, 0.16], '#c4532c')
    s.at([0, 2.28, 0], () => {
      s.paint('plain', RUST, () => s.lathe([[0.24, 0], [0.1, 0.2], [0.05, 0.28], [0.001, 0.28]], { sides: 8 }))
      s.pane('ember', new THREE.CircleGeometry(0.19, 8).rotateX(Math.PI / 2).translate(0, 0.02, 0))
      s.paint('plain', INK, () => s.bar([0, 0.26, 0], [0, H - 2.28, 0], 0.022, { sides: 3 }))
    })
  })

  // carpets over each other, and everything that never made it back to its place
  s.at([-0.1, 0, -5.5], () => rug(s, [[2.1, SAND], [1.94, WINE], [1.62, RUST], [1.16, CREAM], [1.04, PINE], [0.5, SAND]], 13))
  s.at([2.15, 0.02, -4.55], () => runner(s, 1.5, 2.5, PLUM, TAN), [0, 1.2, 0])
  s.at([X0 + 1.5, 0, DOOR], () => runner(s, 1.9, 2.1, BRICK, SAND), [0, Math.PI / 2 - 0.08, 0])
  pouf(s, [-1.75, 0.03, -6.15], 0.44, TEAL)
  books(s, [0.75, 0.02, -6.55], 6, 91)
  books(s, [-1.05, 0.02, -6.9], 3, 92)
  scattered(s, [[1.5, -5.2, 0.4, 'planet'], [1.95, -5.5, -0.5, 'hills'], [-1.4, -4.7, 0.9, 'text']], 0.05)
  // posters that wait for a place on the wall
  s.at([4.35, 0, -8.35], () => {
    s.paint('ribs', '#7a5344', () => s.drum(0.24, 0.28, 0.55, { sides: 7, hollow: true }))
    for (const [x, z, lean, hex] of [[0.05, 0, 0.1, CREAM], [-0.08, 0.05, -0.12, SAND], [0.02, -0.09, 0.02, PALE]] as const) s.paint('plain', hex, () => s.bar([x, 0.05, z], [x + lean * 1.6, 1.15 + lean, z], 0.055, { sides: 6 }))
  })
  s.at([-3.62, 0, -8.35], () => { pot(s, 0.4, 0.55, SHELL); s.at([0, 0.47, 0], () => { palm(s, 1.2, 95, 8, 0.8); bush(s, 0.6, 96, 6) }) })
  crate(s, [-3.75, 0, -7.1], [0.6, 0.5, 0.6], 0.25, '#4f706b')
  s.at([-3.75, 0.5, -7.1], () => { pot(s, 0.17, 0.22, SAND, 6); s.at([0, 0.18, 0], () => blades(s, 0.7, 97, 8)) })
  // a plant that hangs from the ceiling
  s.at([-3.1, H, -5.9], () => {
    s.paint('plain', INK, () => { for (const [x, z] of [[0.18, 0.1], [-0.18, 0.1], [0, -0.2]]) s.bar([0, 0, 0], [x, -0.62, z], 0.016, { sides: 3 }) })
    s.at([0, -0.86, 0], () => { pot(s, 0.22, 0.26, RUST, 7); s.at([0, 0.2, 0], () => { bush(s, 0.6, 98, 9); for (const [a, long] of [[0.4, 0.9], [2.3, 0.6], [4.1, 1.15]]) s.at([Math.sin(a) * 0.2, 0, Math.cos(a) * 0.2], () => vine(s, long, Math.round(a * 30))) }) })
  })
  s.at([1.1, 0, Z + 3.4], () => canopy(s, rounded(4.6, 1.5, 0.75), H - 0.26))
  return s.build()
}

export const quartersMovers = (): Mover[] => cat([-0.35, 0.03, -5.3], 0.35)
