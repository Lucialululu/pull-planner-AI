import * as THREE from 'three'
import { cut, rect, V, type Kit } from './kit'
import { on, tools } from './parts'
import { telescope } from './telescope'

const TURN = Math.PI * 2, UP = V(0, 1, 0), MIDDLE = V(0, 2.6, 0)
/** The dome: how wide, and how many ribs. */
const R = 7.6, RIBS = 20
/** Along a rib, from the wall to the crown: radius and height. */
const RIB = [[R, 1.1], [R * 0.985, 2.6], [R * 0.9, 4.2], [R * 0.7, 5.7], [R * 0.4, 6.7], [1.2, 7.1]]
const spot = (i: number, [r, y]: number[]) => { const a = ((i + 0.5) / RIBS) * TURN; return V(Math.sin(a) * r, y, Math.cos(a) * r) }
/** The side we look in from has no ribs. */
const open = (i: number) => { const a = (i + RIBS) % RIBS; return a <= 1 || a >= RIBS - 2 }

function desk(k: Kit, w: number, i: number) {
  const section = [[-0.4, 0], [0.2, 0], [0.3, 0.62], [0.42, 0.7], [0.42, 0.78], [-0.05, 0.92], [-0.18, 1.32], [-0.32, 1.35], [-0.4, 1.3]]
  k.s.hull.loft([-w / 2, w / 2].map((x) => section.map(([z, y]) => V(x, y, z))), { weight: 'edge', crease: 12 })
  k.quad('ember', ...rect(-w / 2, 0.735, w, 0.014, 0.424))
  k.at([0, 0.92, -0.05], () => {
    k.at([-0.62, 0.21, 0.003], () => tools.radar(k, 0.17))
    k.at([0, 0.21, 0.003], () => tools[i % 2 ? 'plot' : 'bars'](k, 0.68, 0.32, i))
    k.at([0.66, 0.21, 0.003], () => tools[i % 2 ? 'text' : 'plot'](k, 0.46, 0.32, i + 4))
  }, [-0.32, 0, 0])
  k.at([0, 0.78, 0.42], () => {
    k.at([-0.55, 0.25, 0.003], () => tools.keys(k, 0.6, 0.3, 9, 4, i * 3))
    k.at([0.12, 0.25, 0.003], () => tools.knobs(k, 4, 0.1))
    k.at([0.66, 0.25, 0.003], () => tools.levers(k, 3, 0.14))
  }, [-1.28, 0, 0])
  k.at([0, 0.34, 0.262], () => {
    k.at([-0.45, 0, 0], () => on.vent(k, 0.7, 0.34, 4))
    k.at([0.42, 0, 0], () => on.hatch(k, 0.7, 0.34))
  }, [0.16, 0, 0])
}

/** What fills one plate of the low wall, `w` wide; three kinds take turns. */
function plate(k: Kit, w: number, kind: number) {
  if (kind === 0) {
    k.at([-0.55, 0, 0], () => on.vent(k, 0.9, 0.66, 6))
    k.at([0.55, 0, 0], () => on.hatch(k, 0.9, 0.66))
  } else if (kind === 1) {
    k.plate('panel', cut(w - 0.3, 0.66, 0.16, 'two', -0.33), 0.05, 0.02, 'edge')
    k.at([0, -0.1, 0.055], () => on.slits(k, w * 0.55, 15))
    k.at([w * 0.33, 0.12, 0.05], () => on.port(k, 0.1))
    k.line(rect(-w * 0.36, 0.06, w * 0.4, 0.18, 0.054), 'detail', true, 'panel')
  } else {
    k.at([-0.62, 0, 0], () => on.port(k, 0.26))
    k.at([0.02, 0, 0], () => on.hatch(k, 0.62, 0.66))
    k.at([0.72, 0, 0], () => on.port(k, 0.26))
  }
}

/** The telescope room at the top of the ship: its middle at the origin, seen from the front. */
export function dome(k: Kit) {
  for (let i = 0; i < RIBS; i++) {
    const wide = i % 2 === 0
    if (!open(i) || i === 1 || i === RIBS - 2) for (let j = 0; j + 1 < RIB.length; j++) {
      const a = spot(i, RIB[j]), b = spot(i, RIB[j + 1])
      k.beam('frame', a, b, MIDDLE.clone().sub(a.clone().add(b).multiplyScalar(0.5)), wide ? 0.13 : 0.055, wide ? 0.2 : 0.09, { weight: wide ? 'contour' : 'edge', slots: wide, clamps: wide ? [0] : [], step: wide ? 0.38 : 0.9 })
    }
    if (open(i) || open(i + 1)) continue
    for (const [j, w] of [[1, 0.07], [3, 0.06]]) k.beam('frame', spot(i, RIB[j]), spot(i + 1, RIB[j]), MIDDLE.clone().sub(spot(i, RIB[j])), w, 0.07, { step: 0.6 })

    // the low wall, with something on every plate, and desks along the back of it
    const a = spot(i, [R - 0.3, 0]), b = spot(i + 1, [R - 0.3, 0]), long = a.distanceTo(b), middle = a.clone().add(b).multiplyScalar(0.5)
    const across = a.clone().sub(b).normalize(), inwards = middle.clone().normalize().negate()
    k.basis(middle, across, UP, inwards, () => {
      k.wall('hull', cut(long + 0.02, 1.1, 0.001, 'none'))
      k.box('frame', 0, 1.1, 0.12, long + 0.06, 0.14, 0.5, { weight: 'edge' })
      k.quad('ember', ...rect(-long / 2, 0.08, long, 0.022, 0.01))
      k.quad('ember', ...rect(-long / 2, 1.0, long, 0.014, 0.122))
      k.at([0, 0.56, 0.003], () => plate(k, long, i % 3))
    })
    if (i >= 5 && i <= 13 && i !== 9) k.basis(middle.clone().addScaledVector(inwards, 0.55), across, UP, inwards, () => desk(k, long * 0.86, i))
  }
  // the crown
  k.at([0, 7.1, 0], () => {
    k.s.frame.lathe([[1.35, 0.3], [1.4, 0], [1.25, -0.16], [0.95, -0.2], [0.8, -0.1], [0.8, 0.3]], { sides: 20, weight: 'contour', crease: 20 })
    k.glow('slit', new THREE.RingGeometry(1.0, 1.08, 40).rotateX(Math.PI / 2).translate(0, -0.205, 0))
  })
  // rings in the floor, one of them lit, and grids between them
  for (const r of [3.6, 5.4]) k.s.hull.ring(r, 0.008, 'detail', 0, TURN, 60)
  k.glow('ember', new THREE.RingGeometry(4.46, 4.5, 80).rotateX(-Math.PI / 2).translate(0, 0.006, 0))
  for (let i = 0; i < RIBS; i++) {
    const a = ((i + 0.5) / RIBS) * TURN
    k.line([spot(i, [3.6, 0.008]), spot(i, [5.4, 0.008])], 'hair')
    if (i % 2) k.at(spot(i, [5, 0]).toArray(), () => { for (let q = -3; q <= 3; q++) k.box('panel', 0, 0.006, q * 0.09, 0.5, 0.012, 0.04, { weight: 'hair', bevel: 0.003 }) }, [0, a, 0])
  }
  k.at([0, 0, -0.5], () => telescope(k), [0, 0, 0], 1.18)
  k.lamp('spot', [0.6, 6.8, 2.6], '#eef0f4', 42, 18, { to: [0, 2, -0.6], angle: 0.72 })
  k.lamp('point', [0, 1.6, -5.2], '#e8ebf0', 5, 7)
  for (const s of [-1, 1]) k.lamp('point', [s * 5, 1.8, -3.2], '#e8ebf0', 4, 5)
}
