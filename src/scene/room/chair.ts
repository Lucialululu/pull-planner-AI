import * as THREE from 'three'
import type { Weight } from '../lines/Sketch'
import { rect, type Kit, type P, type Pt, type Skin } from './kit'

/** The pilot's seat, seen from behind: x across, y up, looking towards -z. */
export function chair(k: Kit) {
  /** A plate that is the same on both sides; only its right half is given. */
  const plate = (m: Skin, half: Pt[], d: number, z = 0, weight: Weight = 'edge', bevel = 0.02) => k.plate(m, [...half, ...half.map(([x, y]): Pt => [-x, y]).reverse()], d, bevel, weight, z)
  const both = (fn: (s: number) => void) => { fn(-1); fn(1) }

  // the foot
  k.s.hull.lathe([[0.4, 0], [0.4, 0.03], [0.32, 0.07], [0.13, 0.1], [0.09, 0.14], [0.09, 0.4], [0.2, 0.46], [0, 0.46]], { sides: 12, weight: 'edge', crease: 18 })
  k.glow('ember', new THREE.CylinderGeometry(0.402, 0.402, 0.014, 12, 1, true).translate(0, 0.015, 0))
  k.box('panel', 0, 0.52, -0.04, 0.64, 0.13, 0.62, { cut: 0.04, weight: 'edge' })
  k.box('frame', 0, 0.45, -0.04, 0.46, 0.05, 0.5)

  // the back, leaning a little
  k.at([0, 0.5, 0.2], () => {
    plate('hull', [[0.23, 0], [0.33, 0.16], [0.35, 0.5], [0.26, 0.68]], 0.13, 0, 'contour')
    plate('panel', [[0.17, 0.06], [0.24, 0.2], [0.25, 0.47], [0.19, 0.6]], 0.05, 0.13)
    // shells around the shoulders, like the plates on the ship
    both((s) => {
      const o = [[0.27, 0.17], [0.38, 0.22], [0.4, 0.5], [0.29, 0.69], [0.22, 0.69], [0.285, 0.5]].map(([x, y]): Pt => [x * s, y])
      k.plate('frame', s > 0 ? o : o.reverse(), 0.09, 0.015, 'edge', 0.07)
      k.at([s * 0.325, 0.36, 0.163], () => {
        k.quad('ember', ...rect(-0.012, -0.09, 0.024, 0.18))
        for (let i = 0; i < 3; i++) k.box('frame', 0, 0.12 + i * 0.03, 0.006, 0.04, 0.014, 0.012, { weight: 'hair', bevel: 0.003 })
      })
    })
    // the spine
    for (let i = 0; i < 6; i++) k.box(i % 2 ? 'frame' : 'dark', 0, 0.13 + i * 0.08, 0.2, 0.13 - Math.abs(i - 2.5) * 0.01, 0.066, 0.05, { bevel: 0.012, weight: 'edge' })
    for (const y of [0.12, 0.44]) k.quad('ember', ...rect(-0.012, y, 0.024, 0.02, 0.228))
    both((s) => {
      k.at([s * 0.145, 0.44, 0.182], () => { for (let i = 0; i < 5; i++) k.box('dark', 0, -i * 0.034, 0.004, 0.1, 0.016, 0.012, { weight: 'hair', bevel: 0.003 }) })
      k.at([s * 0.14, 0.18, 0.181], () => { k.box('frame', 0, 0, 0.008, 0.09, 0.1, 0.02, { cut: 0.02 }); k.quad('dim', ...rect(-0.028, -0.012, 0.056, 0.01, 0.0185)) })
      for (const [r, d, m] of [[0.012, 0.055, 'dark'], [0.009, 0.075, 'orange']] as const) {
        const q: P[] = [[s * d, 0.6, 0.17], [s * (d + 0.03), 0.68, 0.16], [s * (d + 0.02), 0.77, 0.12]]
        k.s[m].bar(q[0], q[1], r, { sides: 5, weight: 'detail' }).bar(q[1], q[2], r, { sides: 5, weight: 'detail' })
      }
      k.s.white.bar([s * 0.12, 0.64, 0.06], [s * 0.12, 0.8, 0.06], 0.02, { sides: 6, weight: 'edge' })
    })
    // the headrest
    k.at([0, 0.75, 0], () => {
      plate('panel', [[0.15, 0], [0.21, 0.07], [0.2, 0.17], [0.14, 0.22]], 0.12, 0, 'contour')
      plate('hull', [[0.1, 0.035], [0.14, 0.08], [0.135, 0.15], [0.1, 0.185]], 0.025, 0.12, 'edge', 0.008)
      k.quad('ember', ...rect(-0.07, 0.1, 0.14, 0.016, 0.147))
      both((s) => k.box('white', s * 0.19, 0.11, 0.06, 0.045, 0.1, 0.09, { cut: 0.012, weight: 'edge' }))
    })
  }, [0.1, 0, 0])

  // armrests with a stick at the end
  both((s) => {
    k.s.frame.bar([s * 0.36, 0.5, 0.12], [s * 0.45, 0.72, 0.1], 0.03, { sides: 6, weight: 'edge' })
    k.box('panel', s * 0.46, 0.76, -0.12, 0.13, 0.07, 0.6, { cut: 0.02, weight: 'edge' })
    k.box('white', s * 0.46, 0.76, 0.19, 0.1, 0.045, 0.02, { cut: 0.01 })
    k.quad('ember', ...rect(s * 0.46 - 0.03, 0.755, 0.06, 0.01, 0.202))
    k.at([s * 0.46, 0.79, -0.34], () => {
      k.s.dark.lathe([[0.05, 0], [0.045, 0.03], [0.02, 0.05]], { sides: 8, weight: 'detail', crease: 20 })
      k.s.frame.bar([0, 0.03, 0], [0, 0.17, 0.02], 0.018, { sides: 6, weight: 'edge' })
      k.box('orange', 0, 0.2, 0.05, 0.05, 0.08, 0.06, { cut: 0.014, weight: 'edge' })
    })
  })
}
