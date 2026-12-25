import { Sketch } from '../lines/Sketch'
import { display, type Slot } from './parts'
import { before, LEFT } from './plan'

/** A row of frames along the slanted wall on the left, and on along the side wall towards us. */
export const ARCHIVE: Slot[] = [
  ...[3.55, 2.2, 0.85, -0.5, -1.85, -3.2].map((a) => before(LEFT, a, 0.62)),
  ...[3.6, 2.25, 0.9, -0.45].map((a) => before(LEFT - 1, a + 1.6, 0.62)),
].map((p) => ({ ...p, y: 0.62, w: 1.08, h: 2.7, cut: 0.2 }))

/** The archive: everyone there is, each in a frame on a low foot. */
export function buildArchive() {
  const s = new Sketch()
  for (const slot of ARCHIVE) {
    display(s, slot)
    s.at([slot.x, 0, slot.z], () => s.at([0, 0.31, -0.05], () => s.box(0.42, 0.62, 0.2, { weight: 'edge' })), [0, slot.turn, 0])
  }
  return s.build()
}
