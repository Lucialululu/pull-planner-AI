import { Sketch } from '../lines/Sketch'
import { display, gate, shell, type Slot } from './bay'

/** Three frames on each side of the gate, turned a little towards it. */
export const ARCHIVE: Slot[] = [-5.16, -3.87, -2.58, 2.58, 3.87, 5.16].map((x) => ({ x, y: 0.66, z: -2.0 + Math.abs(x) * 0.09, turn: -x * 0.035, w: 1.06, h: 2.64, cut: 0.2 }))

/** The archive: a long wall of upright display frames. */
export function buildArchive() {
  const s = new Sketch()
  shell(s, { half: 6.6, wall: 'solid', strips: [[-6.3, -1.85], [1.85, 6.3]] })
  gate(s, 0)
  for (const slot of ARCHIVE) {
    display(s, slot)
    // each stands on its own low foot
    s.at([slot.x, 0, slot.z - 0.05], () => s.at([0, 0.33, 0], () => s.box(0.42, 0.66, 0.2, { weight: 'edge' })), [0, slot.turn, 0])
  }
  return s.build()
}
