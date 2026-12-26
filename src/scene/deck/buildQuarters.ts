import * as THREE from 'three'
import { Sketch } from '../lines/Sketch'
import { bareWall, canopy, disc, display, doorWall, joints, lamp, lightPanel, moved, outlineAt, plate, porthole, rounded, slab, strip, wall, type Slot } from './parts'
import { GATES, LEFT_DOOR, THICK } from './rooms'

const { x: X0, z: DOOR } = LEFT_DOOR.quarters, X1 = 5.6, Z = -9, FRONT = 1.2, H = 3.85
const SEAT = -2.5, BED = 1.8, TABLE = { x: 4.9, z: -6.4 }

/** My characters: three posters of one size above the bed. */
export const QUARTERS: Slot[] = [-1.55, 0, 1.55].map((x) => ({ x: BED + x, y: 1.42, z: Z + 0.22, turn: 0, w: 1.36, h: 1.74, cut: 0.16 }))

/** My room: a bed, three posters above it, a round window with a seat, a desk and a lamp. */
export function buildQuarters() {
  const s = new Sketch()
  plate(s, X0, X1, Z, FRONT, 0)
  joints(s, X0, X1, Z, FRONT, 1.4)
  plate(s, X0, X1, Z, FRONT, H)
  const window_ = disc(1.1)
  s.at([0, 0, Z], () => {
    wall(s, X0, X1, H, { hole: window_.map(([x, y]) => [x + SEAT, y + 1.96]) })
    s.at([SEAT, 1.96, 0], () => porthole(s, window_, 0.4))
  })
  s.at([0, 0, FRONT], () => bareWall(s, -X1, -X0, H), [0, Math.PI, 0])
  // opposite the doorway: a low cabinet and a wardrobe of four doors
  s.at([X1, 0, (Z + FRONT) / 2], () => {
    bareWall(s, (Z - FRONT) / 2, (FRONT - Z) / 2, H)
    for (let i = 0; i < 4; i++) s.at([0.95 + i * 1.05, 0, 0.36], () => {
      s.at([0, 1.45, 0], () => s.box(1.02, 2.9, 0.7, { weight: 'edge' }))
      outlineAt(s, rounded(0.8, 2.6, 0.24).map(([x, y]) => [x, y + 0.15]), 0.356, 'detail')
      strip(s, [i % 2 ? -0.3 : 0.28, 1.2, 0.36], [i % 2 ? -0.3 : 0.28, 1.7, 0.36], [0.022, 0, 0])
    })
    s.at([-0.7, 0.36, 0.3], () => s.box(1.6, 0.5, 0.56, { weight: 'edge' }))
    strip(s, [-1.3, 0.36, 0.585], [-0.1, 0.36, 0.585], [0, 0.03, 0])
    s.at([-0.6, 0.61, 0.3], () => s.lathe([[0.001, 0], [0.14, 0], [0.2, 0.2], [0.1, 0.42], [0.13, 0.5], [0.001, 0.5]], { weight: 'edge', sides: 32 }))
  }, [0, -Math.PI / 2, 0])
  doorWall(s, X0, DOOR, Z, FRONT, H, GATES.quarters.shape, THICK)
  // the posters hang on a panel of light, and a canopy floats over the bed
  s.at([BED, 1.16, Z + 0.12], () => lightPanel(s, 5.04, 2.26, 0.42))
  for (const slot of QUARTERS) display(s, slot)
  s.at([BED - 0.95, 0, Z + 3.5], () => canopy(s, rounded(6, 1.7, 0.85, 16), H - 0.24))

  // the bed hovers over a strip of light
  const about = (w: number, d: number, r: number, x = 0) => moved(rounded(w, d, r), x, -d / 2)
  s.at([BED, 0, Z + 1.12], () => {
    slab(s, about(3.4, 1.2, 0.35), 0, 0.3, 'edge')
    s.pane('ember', new THREE.PlaneGeometry(2.6, 0.045).translate(0, 0.14, 0.606))
    slab(s, about(4.3, 1.76, 0.44), 0.3, 0.6, 'contour')
    // a cover, and a pillow
    slab(s, about(2.4, 1.24, 0.3, 0.5), 0.6, 0.71, 'edge')
    slab(s, about(0.64, 1.24, 0.24, -1.56), 0.6, 0.73, 'edge')
  })
  // a seat under the window
  s.at([SEAT, 0, Z + 0.52], () => { slab(s, about(2.2, 0.86, 0.3), 0, 0.46, 'contour') })
  // a small table with a lamp over it
  s.at([TABLE.x, 0, TABLE.z], () => {
    s.lathe([[0.001, 0], [0.26, 0], [0.24, 0.03], [0.04, 0.06], [0.04, 0.66], [0.36, 0.68], [0.36, 0.72], [0.001, 0.72]], { weight: 'edge', sides: 40 })
    s.at([-0.04, 0.76, 0.04], () => s.box(0.3, 0.08, 0.22, { weight: 'edge' }), [0, 0.4, 0])
  })
  lamp(s, TABLE.x, 2.3, TABLE.z, H, 0.19)
  // light in the floor on both sides of the way in
  for (const k of [-1, 1]) strip(s, [X0 + 0.5, 0.006, DOOR + k * 1.3], [X0 + 2.6, 0.006, DOOR + k * 1.05], [0, 0, 0.04])
  return s.build()
}
