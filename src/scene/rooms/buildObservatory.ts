import * as THREE from 'three'
import { Body } from '../lines/Body'
import { Sketch } from '../lines/Sketch'
import { shell } from './bay'

const V = (x: number, y: number, z = 0) => new THREE.Vector3(x, y, z)

/**
 * The observatory: a section of the hull whose outer wall is all glass. Two
 * things stand in it: the telescope in its rings and a chart of light. Each has
 * a pane of its own behind it, and nothing ends on or runs along another line.
 */
export const PIVOT = V(1.75, 2.52, -0.35)
const AIM = V(-0.62, 0.34, -0.6).normalize()

/** A flat hoop with slanted edges, around the y axis. */
function hoop(s: Sketch, r: number, wide: number, thick: number, weight: 'contour' | 'edge') {
  s.lathe([[r - thick, -wide * 0.6], [r - thick * 0.4, -wide], [r, -wide * 0.6], [r, wide * 0.6], [r - thick * 0.4, wide], [r - thick, wide * 0.6], [r - thick, -wide * 0.6]], { weight, open: true, sides: 96, crease: 30 })
}

function telescope(s: Sketch) {
  const yaw = Math.atan2(AIM.x, AIM.z)
  // low stage with a ring of light set into it
  s.at([PIVOT.x, 0, PIVOT.z], () => {
    s.lathe([[0, 0], [2.15, 0], [2.05, 0.12], [0, 0.12]], { weight: 'edge', sides: 96 })
    s.pane('ember', new THREE.RingGeometry(1.74, 1.78, 96).rotateX(-Math.PI / 2).translate(0, 0.128, 0))
    s.ring(1.5, 0.125, 'hair', 0, Math.PI * 2, 96)
  })
  // plinth and the standing ring
  s.at([PIVOT.x, 0, PIVOT.z], () => {
    const foot = new Body([0.62, 0.45, -0.45, -0.62].map((z) => {
      const k = Math.abs(z) > 0.5 ? 0.86 : 1
      return { z, ring: [[0.84 * k, 0.8], [1.08 * k, 0.12], [-1.08 * k, 0.12], [-0.84 * k, 0.8]] }
    }))
    foot.draw(s, { weight: 'contour' })
    foot.pane(s, 'ember', 0.3, -0.3, 0.6, 0.7, null)
    s.at([0, PIVOT.y, 0], () => {
      hoop(s, 1.86, 0.09, 0.15, 'contour')
      s.around(48, (i) => i % 4 === 0 && s.line([[0, -0.05, 1.864], [0, 0.05, 1.864]], 'detail'))
    }, [Math.PI / 2, 0, 0])
  }, [0, yaw, 0])

  // the tube and the inner ring turn together; built along +z
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.asin(AIM.y), yaw, 0, 'YXZ'))
  s.with(new THREE.Matrix4().compose(PIVOT, q, V(1, 1, 1)), () => {
    const ring = (w: number, h = w): [number, number][] => [[w * 0.5, h], [w, h * 0.5], [w, -h * 0.5], [w * 0.5, -h], [-w * 0.5, -h], [-w, -h * 0.5], [-w, h * 0.5], [-w * 0.5, h]]
    const tube = new Body([
      { z: 2.5, ring: ring(0.38) },
      { z: 2.36, ring: ring(0.44) },
      { z: 0.75, ring: ring(0.4) },
      { z: 0.5, ring: ring(0.52) },
      { z: -0.5, ring: ring(0.52) },
      { z: -0.8, ring: ring(0.36) },
      { z: -1.75, ring: ring(0.3) },
      { z: -2.05, ring: ring(0.16) },
    ])
    tube.draw(s, { weight: 'contour' })
    for (const z of [1.95, 1.2]) tube.seam(s, Array.from({ length: 9 }, (_, u) => [z, u] as [number, number]), 'hair')
    for (const u of [0, 2, 4, 6]) { tube.pane(s, 'ember', 1.8, 1.35, u + 0.38, u + 0.62, null); tube.seam(s, [[-0.95, u + 0.5], [-1.7, u + 0.5]], 'hair') }
    for (const u of [1, 3, 5, 7]) tube.plate(s, [[0.36, u + 0.16], [0.36, u + 0.84], [-0.36, u + 0.84], [-0.36, u + 0.16]], 0.03, 'detail')
    // two blades that shade the lens; they come out of the face of the tube, well inside its rim
    for (const y of [1, -1]) {
      new Body([[2.44, 0.26, 0.25], [2.8, 0.3, 0.23], [3.35, 0.27, 0.09]].map(([z, h, w]) => ({ z, ring: [[w, h - 0.05], [w * 0.6, h + 0.05], [-w * 0.6, h + 0.05], [-w, h - 0.05]].map(([a, b]) => [a * y, b * y] as [number, number]) }))).draw(s, { weight: 'contour' })
    }
    s.at([0, 0, 2.51], () => { s.at([0, 0, 0], () => { s.ring(0.3, 0, 'edge'); s.ring(0.19, 0, 'detail') }, [Math.PI / 2, 0, 0]); s.pane('ember', new THREE.CircleGeometry(0.07, 24).translate(0, 0, 0.004)) })
    // inner ring and the pins that carry it
    s.at([0, 0, 0], () => hoop(s, 1.2, 0.06, 0.1, 'edge'), [Math.PI / 2, 0, 0])
    for (const x of [1, -1]) {
      s.bar([0.5 * x, 0, 0], [0.62 * x, 0, 0], 0.16, { weight: 'edge' })
      s.bar([0.62 * x, 0, 0], [1.11 * x, 0, 0], 0.05, { weight: 'edge' })
      s.bar([1.19 * x, 0, 0], [1.72 * x, 0, 0], 0.05, { weight: 'edge' })
    }
    // eyepiece
    s.bar([0, 0, -2.05], [0, 0, -2.3], 0.09, { weight: 'edge', sides: 24 })
    s.bar([0, 0, -2.3], [0, 0, -2.38], 0.13, { weight: 'edge', sides: 24 })
  })
}

/** A chart of light: what is on its way, as bodies on thin orbits. */
function chart(s: Sketch) {
  s.at([-3.45, 0, -0.2], () => {
    // the projector lies on the floor, like the stage of the telescope
    s.lathe([[0, 0], [0.72, 0], [0.66, 0.1], [0, 0.1]], { weight: 'edge', sides: 64 })
    s.pane('ember', new THREE.RingGeometry(0.4, 0.44, 64).rotateX(-Math.PI / 2).translate(0, 0.108, 0))
    s.at([0, 2.35, 0], () => {
      s.ball(0.1, { weight: 'edge' }, 24)
      for (const [r, a, size, lit] of [[0.36, 2.2, 0.035, 0], [0.64, 0.5, 0.055, 1], [0.92, 3.9, 0.045, 0]] as const) {
        s.ring(r, 0, lit ? 'edge' : 'hair', 0, Math.PI * 2, 96)
        s.at([Math.sin(a) * r, 0, Math.cos(a) * r], () => {
          if (lit) s.pane('ember', new THREE.SphereGeometry(size, 20, 12))
          else s.ball(size, { weight: 'edge' }, 20)
        })
      }
    }, [0.3, 0, -0.14])
  })
}

export function buildObservatory() {
  const s = new Sketch()
  shell(s, { half: 5.4, wall: 'glass', ribs: [-1.75] })
  telescope(s)
  chart(s)
  return s.build()
}
