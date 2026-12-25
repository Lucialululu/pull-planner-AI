import * as THREE from 'three'
import { Body } from '../lines/Body'
import { Sketch } from '../lines/Sketch'
import { display, eight, exitDoor, exitShape, joints, lamp, plate, porthole, strip, wall, type Slot } from './parts'
import { ROOMS } from './rooms'

const X0 = -6.4, X1 = 6.6, Z = -7, H = 3.6, IN = -0.52

/** My characters: three posters of one size above the bed. */
export const QUARTERS: Slot[] = [0.75, 2.3, 3.85].map((x) => ({ x, y: 1.42, z: Z + 0.1, turn: 0, w: 1.36, h: 1.74, cut: 0.16 }))

/** My room: a bed, three posters above it, a round window with a seat, a desk and a lamp. */
export function buildQuarters() {
  const s = new Sketch()
  plate(s, X0, X1, Z, 0, 0)
  joints(s, X0, X1, Z, 0, 1.4)
  plate(s, X0, X1, Z, 0, H)
  const window_ = eight(2.24, 2.06, 0.65)
  const door = ROOMS[3].exit.at[0]
  s.at([0, 0, Z], () => {
    wall(s, X0, X1, H, { hole: window_.map(([x, y]) => [x - 1.75, y + 1.96]), door: exitShape(door) })
    s.at([door, 0, 0], () => exitDoor(s))
    s.at([-1.75, 1.96, 0], () => porthole(s, window_, 0.4))
  })
  for (const [x, turn] of [[X0, Math.PI / 2], [X1, -Math.PI / 2]] as const) s.at([x, 0, (Z + IN) / 2], () => wall(s, (Z - IN) / 2, (IN - Z) / 2, H), [0, turn, 0])
  // a cove along the ceiling keeps the light soft
  s.at([(X0 + X1) / 2, H - 0.14, Z + 0.16], () => s.box(X1 - X0, 0.28, 0.32, { weight: 'edge' }))
  strip(s, [X0 + 0.3, H - 0.285, Z + 0.325], [X1 - 0.3, H - 0.285, Z + 0.325], [0, 0.04, 0])
  for (const slot of QUARTERS) display(s, slot)

  // the bed hovers over a strip of light
  s.at([2.3, 0, Z + 0.98], () => {
    const ring = (w: number, y0: number, y1: number): [number, number][] => [[w, y1 - 0.1], [w - 0.08, y1], [-w, y1], [-w, y0 + 0.1], [-w + 0.12, y0], [w - 0.22, y0]]
    s.at([0, 0, 0], () => {
      new Body([{ z: -2.05, ring: ring(0.78, 0.36, 0.6) }, { z: -1.9, ring: ring(0.86, 0.3, 0.66) }, { z: 1.9, ring: ring(0.86, 0.3, 0.66) }, { z: 2.05, ring: ring(0.78, 0.36, 0.6) }]).draw(s, { weight: 'contour' })
      // pillow and a folded cover
      new Body([{ z: -1.78, ring: [[0.6, 0.67], [0.54, 0.8], [-0.62, 0.84], [-0.62, 0.67]] }, { z: -1.2, ring: [[0.6, 0.67], [0.54, 0.75], [-0.62, 0.78], [-0.62, 0.67]] }]).draw(s, { weight: 'edge' })
      new Body([{ z: -0.5, ring: [[0.9, 0.5], [0.88, 0.72], [-0.7, 0.74], [-0.7, 0.67]] }, { z: 1.94, ring: [[0.9, 0.5], [0.88, 0.71], [-0.7, 0.72], [-0.7, 0.67]] }]).draw(s, { weight: 'edge' })
    }, [0, Math.PI / 2, 0])
    s.at([0, 0.15, -0.1], () => s.box(3.3, 0.3, 1.1, { weight: 'edge' }))
    s.pane('ember', new THREE.PlaneGeometry(3, 0.045).translate(0, 0.12, 0.456))
  })
  // a seat under the window
  s.at([-1.75, 0.2, Z + 0.42], () => { s.box(2.7, 0.4, 0.84, { weight: 'contour' }); s.at([0, 0.25, 0], () => s.box(2.5, 0.1, 0.74, { weight: 'edge' })) })
  // a small table with a lamp over it
  s.at([5.3, 0, Z + 1.1], () => {
    s.lathe([[0.001, 0], [0.26, 0], [0.24, 0.03], [0.04, 0.06], [0.04, 0.56], [0.44, 0.58], [0.44, 0.62], [0.001, 0.62]], { weight: 'edge', sides: 40 })
    s.at([-0.08, 0.66, 0.08], () => s.box(0.3, 0.08, 0.22, { weight: 'edge' }), [0, 0.4, 0])
  })
  lamp(s, 5.3, 2.3, Z + 1.1, H, 0.28)
  return s.build()
}
