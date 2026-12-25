import * as THREE from 'three'
import { Body } from '../lines/Body'
import { Sketch } from '../lines/Sketch'
import { display, gate, shell, type Slot } from './bay'

export const QUARTERS_GATE = 2.35
/** My characters, above the berth. */
export const QUARTERS: Slot[] = [
  { x: -3.25, y: 1.95, z: -2.75, turn: 0.06, w: 1.12, h: 1.5, cut: 0.17 },
  { x: -1.75, y: 1.75, z: -2.6, turn: 0, w: 1.5, h: 2.0, cut: 0.2 },
  { x: -0.25, y: 1.95, z: -2.75, turn: -0.06, w: 1.12, h: 1.5, cut: 0.17 },
]

/** My quarters: a smaller room with one berth, and my characters on the wall above it. */
export function buildQuarters() {
  const s = new Sketch()
  shell(s, { half: 4.4, wall: 'solid', strips: [] })
  gate(s, QUARTERS_GATE)
  for (const slot of QUARTERS) display(s, slot)
  // the berth: a long shallow shell that hovers over a strip of light
  s.at([-1.95, 0, -1.7], () => {
    const ring = (w: number, y0: number, y1: number): [number, number][] => [[w, y1 - 0.1], [w - 0.08, y1], [-w, y1], [-w, y0 + 0.1], [-w + 0.12, y0], [w - 0.22, y0]]
    s.at([0, 0, 0], () => {
      new Body([{ z: -1.75, ring: ring(0.62, 0.42, 0.66) }, { z: -1.57, ring: ring(0.72, 0.36, 0.72) }, { z: 1.57, ring: ring(0.72, 0.36, 0.72) }, { z: 1.75, ring: ring(0.62, 0.42, 0.66) }]).draw(s, { weight: 'contour' })
      new Body([{ z: -1.45, ring: [[0.52, 0.74], [0.46, 0.8], [-0.5, 0.82], [-0.5, 0.74]] }, { z: -0.95, ring: [[0.52, 0.74], [0.46, 0.77], [-0.5, 0.78], [-0.5, 0.74]] }]).draw(s, { weight: 'edge' })
    }, [0, Math.PI / 2, 0])
    s.at([0, 0.18, 0], () => s.box(2.7, 0.36, 0.9, { weight: 'edge' }))
    s.pane('ember', new THREE.PlaneGeometry(2.4, 0.05).translate(0, 0.12, 0.456))
  })
  return s.build()
}
