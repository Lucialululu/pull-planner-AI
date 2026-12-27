import * as THREE from 'three'
import { rect, V, type Kit, type P, type Skin } from './kit'
import { on } from './parts'
import type { Solid } from '../lines/Sketch'

const TURN = Math.PI * 2
const both = (fn: (s: number) => void) => { fn(-1); fn(1) }
/** A point on a circle around the y axis. */
const onRing = (a: number, r: number, y: number) => V(Math.sin(a) * r, y, Math.cos(a) * r)
/** Where it points and how high it turns. */
const YAW = 0.62, TILT = 1.14, HIGH = 2.52

const turned = (k: Kit) => (m: Skin, p: [number, number][], o: Solid & { sides?: number } = {}) => k.s[m].lathe(p, { sides: 8, weight: 'edge', crease: 14, ...o })

/** What it stands on: a round stage, a stepped block, and the great ring. */
function stand(k: Kit) {
  const L = turned(k)
  L('hull', [[2.5, 0], [2.44, 0.1], [2.2, 0.13], [2.12, 0.26], [0, 0.26]], { sides: 16 })
  k.glow('ember', new THREE.CylinderGeometry(2.512, 2.512, 0.022, 16, 1, true).translate(0, 0.02, 0))
  k.glow('ember', new THREE.RingGeometry(1.72, 1.76, 48).rotateX(-Math.PI / 2).translate(0, 0.265, 0))
  for (const r of [1.5, 1.98]) k.s.hull.ring(r, 0.264, 'detail', 0, TURN, 32)
  for (let i = 0; i < 16; i++) {
    const a = ((i + 0.5) / 16) * TURN
    k.line([onRing(a, 1.5, 0.264), onRing(a, 1.7, 0.264)])
    k.at(onRing(a, 2.31, 0.12).toArray(), () => k.box(i % 4 ? 'panel' : 'white', 0, 0.02, 0.07, 0.42, 0.05, 0.14, { weight: 'edge' }), [0, a, 0])
  }
  for (let i = 0; i < 72; i++) { const a = (i / 72) * TURN; k.line([onRing(a, i % 6 ? 1.86 : 1.8, 0.265), onRing(a, 1.94, 0.265)], 'hair') }

  k.at([0, 0, 0], () => {
    const block = (x: number, y0: number, y1: number, z: number) => [[-x, y0], [-x, y1 - 0.12], [-x + 0.14, y1], [x - 0.14, y1], [x, y1 - 0.12], [x, y0]].map(([a, b]) => V(a, b, z))
    k.s.frame.loft([-0.72, -0.6, 0.6, 0.72].map((z) => (Math.abs(z) > 0.65 ? block(1.05, 0.26, 0.6, z) : block(1.2, 0.26, 0.68, z))), { weight: 'contour', crease: 12 })
    k.s.panel.loft([-0.5, -0.4, 0.4, 0.5].map((z) => (Math.abs(z) > 0.45 ? block(0.78, 0.6, 0.86, z) : block(0.9, 0.6, 0.94, z))), { weight: 'edge', crease: 12 })
    both((s) => {
      const face: P = [0, s > 0 ? 0 : Math.PI, 0]
      k.at([0, 0.46, s * 0.722], () => { k.at([-0.5, 0, 0], () => on.vent(k, 0.62, 0.24, 4)); k.at([0.42, 0, 0], () => on.hatch(k, 0.6, 0.24)) }, face)
      k.at([s * 1.202, 0.44, 0], () => on.hatch(k, 0.8, 0.26), [0, (s * Math.PI) / 2, 0])
      k.at([0, 0.78, s * 0.502], () => on.slits(k, 0.9, 14, -0.02), face)
    })
    k.at([0, HIGH, 0], () => {
      const r = 1.88, wide = 0.13, thick = 0.19
      k.s.frame.lathe([[r - thick, -wide * 0.6], [r - thick * 0.4, -wide], [r, -wide * 0.6], [r, wide * 0.6], [r - thick * 0.4, wide], [r - thick, wide * 0.6], [r - thick, -wide * 0.6]], { sides: 32, weight: 'contour', crease: 25 })
      k.glow('ember', new THREE.CylinderGeometry(1.688, 1.688, 0.03, 64, 1, true))
      for (const q of [1.72, 1.8]) k.s.frame.ring(q, 0.134, 'detail', 0, TURN, 64)
      for (let i = 0; i < 96; i++) { const a = (i / 96) * TURN; k.line([onRing(a, 1.72, 0.12), onRing(a, i % 8 ? 1.76 : 1.8, 0.134)], i % 8 ? 'hair' : 'edge', false, 'frame') }
      for (let i = 0; i < 16; i++) {
        const a = ((i + 0.5) / 16) * TURN
        k.at(onRing(a, 1.79, 0).toArray(), () => {
          if (i % 4 !== 1) return k.box('panel', 0, 0, 0.11, 0.1, 0.29, 0.22, { cut: 0.03, weight: 'edge' })
          k.box('white', 0, 0, 0.13, 0.3, 0.32, 0.26, { cut: 0.06, weight: 'edge' })
          k.box('panel', 0, 0, 0.15, 0.16, 0.16, 0.03)
        }, [0, a, 0])
      }
    }, [0, 0, Math.PI / 2])
  }, [0, YAW, 0])
}

/** The tube that turns inside the ring; built upwards, its lens at the top. */
function tube(k: Kit) {
  const L = turned(k)
  L('white', [[0.4, 0.6], [0.42, 0.62], [0.44, 2.0], [0.4, 2.02]])
  L('orange', [[0.41, 1.98], [0.51, 2.04], [0.52, 2.3], [0.45, 2.42]])
  L('dark', [[0.45, 2.42], [0.4, 2.3], [0.38, 2.26], [0, 2.26]])
  k.glow('ice', new THREE.CircleGeometry(0.13, 8).rotateX(-Math.PI / 2).translate(0, 2.275, 0))
  for (const r of [0.2, 0.3]) k.s.white.ring(r, 2.28, 'detail', 0, TURN, 24)
  // plates that shade the lens
  for (let s = 0; s < 4; s++) k.at([0, 0, 0], () => void k.s.frame.loft([[2.3, 0.2, 0.5], [2.6, 0.22, 0.54], [3.05 - (s % 2) * 0.2, 0.08, 0.46]].map(([y, a, r]) => [V(-a, y, r), V(a, y, r), V(a * 0.8, y, r + 0.05), V(-a * 0.8, y, r + 0.05)]), { weight: 'edge', crease: 12 }), [0, (s * Math.PI) / 2 + Math.PI / 8, 0])
  L('frame', [[0.42, -0.78], [0.56, -0.5], [0.58, 0.5], [0.46, 0.74], [0.4, 0.74]])
  L('white', [[0.16, -2.05], [0.3, -1.75], [0.37, -0.76]])
  L('panel', [[0.0, -2.12], [0.17, -2.12], [0.2, -2.02], [0.2, -1.96]])
  for (const y of [-0.42, 0.42]) L('white', [[0.57, y - 0.05], [0.63, y - 0.03], [0.63, y + 0.03], [0.57, y + 0.05]])
  for (const y of [0.8, 1.1, 1.7]) k.s.white.ring(0.445, y, 'detail', 0, TURN, 8)
  for (const y of [-1.0, -1.3, -1.6]) k.s.white.ring(0.395 - (-y - 0.76) * 0.07, y, 'detail', 0, TURN, 8)
  const flat = Math.cos(Math.PI / 8)
  for (let i = 0; i < 8; i++) k.at([0, 0, 0], () => {
    k.at([0, 0, 0.572 * flat], () => (i % 2 ? on.hatch(k, 0.34, 0.62) : on.vent(k, 0.34, 0.62, 6)))
    k.at([0, 1.42, 0.437 * flat], () => { if (i % 2) k.quad('ember', ...rect(-0.07, -0.16, 0.14, 0.34, 0.006)); k.line(rect(-0.12, -0.24, 0.24, 0.5, 0.005), 'detail', true, 'white') })
    k.box('white', 0, 2.17, 0.515 * flat + 0.03, 0.09, 0.12, 0.04, { weight: 'edge' })
  }, [0, ((i + 0.5) / 8) * TURN, 0])

  // finder, pistons, cables
  k.at([0, 0, 0.66], () => {
    L('frame', [[0.05, -0.9], [0.09, -0.86], [0.09, 0.7], [0.13, 0.78], [0.13, 1.1], [0.1, 1.1], [0.1, 1.0], [0, 1.0]])
    for (const y of [-0.5, 0.5]) k.box('white', 0, y, 0.09, 0.24, 0.1, 0.24, { weight: 'edge' })
  })
  both((s) => {
    k.s.white.bar([s * 0.42, 0.7, -0.3], [s * 0.5, 1.95, -0.22], 0.025, { sides: 6, weight: 'detail' })
    k.s.frame.bar([s * 0.42, 0.55, -0.3], [s * 0.46, 1.3, -0.26], 0.045, { sides: 6, weight: 'detail' })
  })
  for (const [x, z] of [[0.3, 0.3], [0.36, 0.22]]) {
    const q: P[] = [[x * 1.5, 0.3, z * 1.5], [x * 1.75, -0.4, z * 1.75], [x * 1.45, -1.1, z * 1.45], [x * 0.7, -1.8, z * 0.7]]
    for (let i = 0; i < 3; i++) k.s.dark.bar(q[i], q[i + 1], 0.02, { sides: 5, weight: 'detail' })
  }
  // the eyepiece with its handles
  L('dark', [[0, -2.42], [0.13, -2.42], [0.15, -2.36], [0.15, -2.2], [0.09, -2.14]])
  k.glow('ember', new THREE.CylinderGeometry(0.153, 0.153, 0.025, 8, 1, true).translate(0, -2.28, 0))
  both((s) => {
    k.s.white.bar([s * 0.18, -2.0, 0], [s * 0.36, -2.1, 0], 0.022, { sides: 6, weight: 'detail' })
    k.s.orange.bar([s * 0.36, -2.02, 0], [s * 0.36, -2.28, 0], 0.035, { sides: 6, weight: 'edge' })
  })
  // the inner ring, and the pins that carry everything
  k.s.orange.lathe([[1.1, -0.05], [1.14, -0.08], [1.2, -0.05], [1.2, 0.05], [1.14, 0.08], [1.1, 0.05], [1.1, -0.05]], { sides: 28, weight: 'edge', crease: 25 })
  for (let i = 0; i < 14; i++) { const a = (i / 14) * TURN; k.at(onRing(a, 1.15, 0).toArray(), () => k.box('frame', 0, 0, 0.07, 0.09, 0.19, 0.14), [0, a, 0]) }
  both((s) => {
    k.s.frame.bar([0, 0, s * 0.55], [0, 0, s * 0.72], 0.19, { sides: 8, weight: 'edge' })
    k.s.white.bar([0, 0, s * 0.7], [0, 0, s * 1.75], 0.06, { sides: 8, weight: 'edge' })
    for (const q of [0.95, 1.4]) k.s.frame.bar([0, 0, s * q], [0, 0, s * (q + 0.12)], 0.1, { sides: 8, weight: 'edge' })
  })
}

export function telescope(k: Kit) {
  stand(k)
  k.at([0, HIGH, 0], () => k.at([0, 0, 0], () => tube(k), [0, 0, TILT]), [0, YAW, 0])
}
