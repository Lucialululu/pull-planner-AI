import * as THREE from 'three'
import { Body } from '../lines/Body'
import { Sketch } from '../lines/Sketch'
import { display, porthole, type Slot } from './parts'
import { before, RIGHT } from './plan'

/** My characters, above the berth. */
export const QUARTERS: Slot[] = [
  { ...before(RIGHT, -2.75, 0.2), y: 1.98, w: 1.12, h: 1.5, cut: 0.17 },
  { ...before(RIGHT, -1.25, 0.26), y: 1.78, w: 1.5, h: 2.0, cut: 0.2 },
  { ...before(RIGHT, 0.25, 0.2), y: 1.98, w: 1.12, h: 1.5, cut: 0.17 },
]

/** My corner of the room: a berth, my characters above it and a porthole of its own. */
export function buildQuarters() {
  const s = new Sketch()
  for (const slot of QUARTERS) display(s, slot)
  // the berth: a long shallow shell that hovers over a strip of light
  const berth = before(RIGHT, -1.05, 1.35)
  s.at([berth.x, 0, berth.z], () => {
    const ring = (w: number, y0: number, y1: number): [number, number][] => [[w, y1 - 0.1], [w - 0.08, y1], [-w, y1], [-w, y0 + 0.1], [-w + 0.12, y0], [w - 0.22, y0]]
    s.at([0, 0, 0], () => {
      new Body([{ z: -1.75, ring: ring(0.62, 0.42, 0.66) }, { z: -1.57, ring: ring(0.72, 0.36, 0.72) }, { z: 1.57, ring: ring(0.72, 0.36, 0.72) }, { z: 1.75, ring: ring(0.62, 0.42, 0.66) }]).draw(s, { weight: 'contour' })
      new Body([{ z: -1.45, ring: [[0.52, 0.74], [0.46, 0.84], [-0.5, 0.88], [-0.5, 0.74]] }, { z: -0.95, ring: [[0.52, 0.74], [0.46, 0.8], [-0.5, 0.82], [-0.5, 0.74]] }]).draw(s, { weight: 'edge' })
    }, [0, Math.PI / 2, 0])
    s.at([0, 0.18, 0], () => s.box(2.7, 0.36, 0.9, { weight: 'edge' }))
    s.pane('ember', new THREE.PlaneGeometry(2.4, 0.05).translate(0, 0.12, 0.456))
  }, [0, berth.turn, 0])
  // it stands in front of the wall, which leans back here
  const round = before(RIGHT, 2.45, 1.735)
  s.at([round.x, 0.52, round.z], () => porthole(s, 0), [0, round.turn, 0], 0.86)
  return s.build()
}
