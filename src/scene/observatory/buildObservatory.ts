import * as THREE from 'three'
import { Body } from '../lines/Body'
import { Sketch } from '../lines/Sketch'
import { bay } from '../rooms/bay'

const V = (x: number, y: number, z = 0) => new THREE.Vector3(x, y, z)

/**
 * The observatory: a section of the hull whose outer wall is all glass. Three
 * things stand in it: the telescope in its rings, a seat, and a chart of light.
 */
const PIVOT = V(0.95, 2.42, -0.55)
const AIM = V(-0.62, 0.5, -0.6).normalize()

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
      return { z, ring: [[0.42 * k, 0.72], [0.62 * k, 0.46], [0.8 * k, 0.12], [-0.8 * k, 0.12], [-0.62 * k, 0.46], [-0.42 * k, 0.72]] }
    }))
    foot.draw(s, { weight: 'contour' })
    foot.seam(s, [[0.45, 1.5], [-0.45, 1.5]], 'hair')
    foot.pane(s, 'ember', 0.3, -0.3, 1.2, 1.32, null)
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
    // two blades that shade the lens, like the prow of the ship
    for (const y of [1, -1]) s.loft([[2.3, 0.4, 0.3], [2.9, 0.44, 0.27], [3.75, 0.4, 0.1]].map(([z, h, w]) => [V(-w, h * y, z), V(-w * 0.6, (h + 0.07) * y, z), V(w * 0.6, (h + 0.07) * y, z), V(w, h * y, z)]), { weight: 'contour', crease: 12 })
    s.at([0, 0, 2.51], () => { s.at([0, 0, 0], () => { s.ring(0.3, 0, 'edge'); s.ring(0.19, 0, 'detail') }, [Math.PI / 2, 0, 0]); s.pane('ember', new THREE.CircleGeometry(0.07, 24).translate(0, 0, 0.004)) })
    // inner ring and the pins that carry it
    s.at([0, 0, 0], () => hoop(s, 1.5, 0.06, 0.1, 'edge'), [Math.PI / 2, 0, 0])
    for (const x of [1, -1]) {
      s.bar([0.5 * x, 0, 0], [1.42 * x, 0, 0], 0.05, { weight: 'edge' })
      s.bar([1.48 * x, 0, 0], [1.74 * x, 0, 0], 0.08, { weight: 'edge' })
    }
    // eyepiece
    s.bar([0, 0, -2.05], [0, 0, -2.3], 0.09, { weight: 'edge', sides: 24 })
    s.bar([0, 0, -2.3], [0, 0, -2.38], 0.13, { weight: 'edge', sides: 24 })
  })
}

/** A reclined seat on one leg, looking up into the eyepiece. */
function seat(s: Sketch) {
  s.at([3.35, 0, 1.75], () => {
    const side: [number, number][] = [[1.02, 1.5], [0.42, 0.62], [-0.35, 0.5], [-0.72, 0.22]]
    const under: [number, number][] = [[1.12, 1.45], [0.5, 0.52], [-0.38, 0.41], [-0.78, 0.18]]
    s.loft(side.map(([z, y], i) => {
      const w = [0.24, 0.34, 0.32, 0.24][i]
      return [V(-w, y, z), V(w, y, z), V(w * 0.8, under[i][1], under[i][0]), V(-w * 0.8, under[i][1], under[i][0])]
    }), { weight: 'contour', crease: 12 })
    s.line([V(-0.2, 0.71, 0.48), V(0.2, 0.71, 0.48)], 'hair')
    s.at([0, 0, 0.1], () => s.lathe([[0.36, 0], [0.32, 0.05], [0.07, 0.09], [0.05, 0.46], [0, 0.46]], { weight: 'edge', sides: 36 }))
  }, [0, 0.78, 0])
}

/** A chart of light: what is on its way, as bodies on thin orbits. */
function chart(s: Sketch) {
  s.at([-3.3, 0, 0.55], () => {
    s.lathe([[0.62, 0], [0.56, 0.1], [0.3, 0.16], [0.26, 0.62], [0.5, 0.78], [0.5, 0.86], [0, 0.86]], { weight: 'edge', sides: 8, crease: 12 })
    s.pane('ember', new THREE.RingGeometry(0.3, 0.33, 48).rotateX(-Math.PI / 2).translate(0, 0.866, 0))
    s.at([0, 1.75, 0], () => {
      s.ball(0.1, { weight: 'edge' }, 24)
      for (const [r, a, size, lit] of [[0.42, 2.2, 0.035, 0], [0.74, 0.5, 0.055, 1], [1.08, 3.9, 0.045, 0], [1.42, 5.3, 0.07, 0]] as const) {
        s.ring(r, 0, lit ? 'edge' : 'hair', 0, Math.PI * 2, 96)
        s.at([Math.sin(a) * r, 0, Math.cos(a) * r], () => {
          if (lit) s.pane('ember', new THREE.SphereGeometry(size, 20, 12))
          else s.ball(size, { weight: 'edge' }, 20)
        })
      }
      for (let i = 0; i < 48; i++) { const a = (i / 48) * Math.PI * 2; s.line([[Math.sin(a) * 1.52, 0, Math.cos(a) * 1.52], [Math.sin(a) * (i % 6 ? 1.56 : 1.64), 0, Math.cos(a) * (i % 6 ? 1.56 : 1.64)]], i % 6 ? 'hair' : 'detail') }
    }, [0.2, 0, -0.14])
  })
}

export function buildObservatory() {
  const s = new Sketch()
  bay(s, { wall: 'glass', ribs: [-5.6, -1.9, 1.9, 5.6] })
  telescope(s)
  seat(s)
  chart(s)
  return s.build()
}
