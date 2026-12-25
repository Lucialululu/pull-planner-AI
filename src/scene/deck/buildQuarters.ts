import * as THREE from 'three'
import { Body } from '../lines/Body'
import { Sketch } from '../lines/Sketch'
import { display, eight, joints, lamp, loopBand, plate, porthole, strip, wall, type Slot } from './parts'

const X0 = -5.8, X1 = 5.4, Z = -5.6, H = 3.6, IN = -0.52
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)

/** My characters: three posters of one size above the bed. */
export const QUARTERS: Slot[] = [-0.52, 1.03, 2.58].map((x) => ({ x, y: 1.42, z: Z + 0.1, turn: 0, w: 1.36, h: 1.74, cut: 0.16 }))

/** My room: a bed, three posters above it, a round window with a seat, a desk and a lamp. */
export function buildQuarters() {
  const s = new Sketch()
  plate(s, X0, X1, Z, 0, 0)
  joints(s, X0, X1, Z, 0, 1.4)
  plate(s, X0, X1, Z, 0, H)
  const window_ = eight(2.5, 2.3, 0.72)
  s.at([0, 0, Z], () => {
    wall(s, X0, X1, H, { hole: window_.map(([x, y]) => [x - 3, y + 2.0]) })
    s.at([-3, 2.0, 0], () => porthole(s, window_, 0.4))
  })
  for (const [x, turn] of [[X0, Math.PI / 2], [X1, -Math.PI / 2]] as const) s.at([x, 0, (Z + IN) / 2], () => wall(s, (Z - IN) / 2, (IN - Z) / 2, H), [0, turn, 0])
  // a cove along the ceiling keeps the light soft
  s.at([(X0 + X1) / 2, H - 0.14, Z + 0.16], () => s.box(X1 - X0, 0.28, 0.32, { weight: 'edge' }))
  strip(s, [X0 + 0.3, H - 0.285, Z + 0.325], [X1 - 0.3, H - 0.285, Z + 0.325], [0, 0.04, 0])
  for (const slot of QUARTERS) display(s, slot)

  // the bed hovers over a strip of light
  s.at([1, 0, Z + 0.98], () => {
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
  s.at([-3.2, 0.24, Z + 0.42], () => { s.box(2.7, 0.48, 0.84, { weight: 'contour' }); s.at([0, 0.29, 0], () => s.box(2.5, 0.1, 0.74, { weight: 'edge' })) })
  // a small table with a lamp over it, and shelves in the corner
  s.at([4.05, 0, Z + 1.1], () => {
    s.lathe([[0.001, 0], [0.26, 0], [0.24, 0.03], [0.04, 0.06], [0.04, 0.56], [0.44, 0.58], [0.44, 0.62], [0.001, 0.62]], { weight: 'edge', sides: 40 })
    s.at([-0.08, 0.66, 0.08], () => s.box(0.3, 0.08, 0.22, { weight: 'edge' }), [0, 0.4, 0])
  })
  lamp(s, 4.05, 2.3, Z + 1.1, H, 0.28)
  s.at([X0 + 0.3, 1.5, -3.4], () => {
    s.box(0.6, 3.0, 1.9, { weight: 'contour' })
    for (const y of [-0.75, 0, 0.75]) s.line([[0.304, y, -0.95], [0.304, y, 0.95]], 'detail')
    s.line([[0.304, -1.5, 0], [0.304, 1.5, 0]], 'detail')
  })
  // an eight-sided rug
  const rug = (r: number) => eight(r * 2.6, r * 1.5, r * 0.44).map(([x, y]) => V(x - 0.7, 0.008, -2.6 + y))
  s.line(rug(1), 'detail', true).line(rug(0.86), 'hair', true)
  loopBand(s, rug(0.93), rug(0.945))
  return s.build()
}
