import * as THREE from 'three'
import { Body } from '../lines/Body'
import { Sketch } from '../lines/Sketch'
import { arcBand, archway, flat, frame, lightLoop, slab } from './parts'
import { GATES } from './rooms'

const V = (x: number, y: number, z = 0) => new THREE.Vector3(x, y, z)

const PIVOT = V(1.75, 2.52, -0.35)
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

const R = 9, FAR = -9.6, SIDES = 20
/** The dome, from the low wall to its cap: radius and height. */
const DOME: [number, number][] = [[R, 1.05], [R * 0.985, 2.7], [R * 0.9, 4.5], [R * 0.7, 6.2], [R * 0.4, 7.3], [1.1, 7.7]]

/** A long desk that follows the wall, with light set into its top. Angles as seen from the middle of the room. */
function console_(s: Sketch, from: number, to: number) {
  const top = arcBand(6.3, 7.7, from, to)
  slab(s, top, 0, 0.66, 'contour')
  flat(s, 0.666, () => lightLoop(s, top, -0.3, 0.04, 0))
}

/** The room of the telescope: a round floor under a dome of glass. */
export function buildUpcoming() {
  const s = new Sketch()
  const spot = (i: number, r: number, y: number) => { const a = ((i + 0.5) / SIDES) * Math.PI * 2; return V(Math.sin(a) * r, y, FAR + Math.cos(a) * r) }
  // the lock of the doorway stands in these three sections, up to the fourth row of the glass
  const lock = (i: number) => i === 0 || i >= SIDES - 2
  s.solid(new THREE.CircleGeometry(R, SIDES, Math.PI / SIDES).rotateX(-Math.PI / 2).translate(0, 0, FAR), { silent: true, open: true })
  s.solid(new THREE.PlaneGeometry(6.6, 1.6).rotateX(-Math.PI / 2).translate(0, -0.004, -0.8), { silent: true, open: true })
  for (let i = 0; i < SIDES; i++) {
    const side = (a: [number, number], b: [number, number]) => (u: number, v: number) => spot(i, a[0], a[1]).lerp(spot(i + 1, a[0], a[1]), u).lerp(spot(i, b[0], b[1]).lerp(spot(i + 1, b[0], b[1]), u), v)
    // the low wall leans out, with a sill and a strip of light under it
    if (!lock(i)) {
    s.sheet(side([R - 0.35, 0], [R - 0.05, 0.9]), 1, 1, { weight: 'edge' })
    s.sheet(side([R - 0.32, 0.9], DOME[0]), 1, 1, { weight: 'edge' })
    s.sheet((u, v) => side([R - 0.262, 0.3], [R - 0.248, 0.345])(0.06 + u * 0.88, v), 3, 1, 'ember')
    }
    for (let j = lock(i) ? 3 : 0; j + 1 < DOME.length; j++) {
      s.sheet(side(DOME[j], DOME[j + 1]), 1, 1, 'glass')
      if (j) s.line([spot(i, DOME[j][0] - 0.02, DOME[j][1]), spot(i + 1, DOME[j][0] - 0.02, DOME[j][1])], 'detail')
    }
  }
  // ribs carry the glass
  for (let i = 0; i < SIDES; i++) {
    const from = lock(i) && lock((i + SIDES - 1) % SIDES) ? 3 : 0
    const wide = i % 2 ? 0.045 : 0.09, deep = i % 2 ? 0.12 : 0.26
    const a = ((i + 0.5) / SIDES) * Math.PI * 2, across = V(Math.cos(a), 0, -Math.sin(a))
    s.loft(DOME.slice(from).map(([r, y], k) => {
      const j = k + from
      const [pr, py] = DOME[Math.max(0, j - 1)], [nr, ny] = DOME[Math.min(DOME.length - 1, j + 1)]
      const inward = new THREE.Vector2(-(ny - py), nr - pr).normalize()
      const p = (w: number, d: number) => spot(i, r + inward.x * d, y + inward.y * d).addScaledVector(across, w)
      return [p(-wide, 0), p(-wide, deep), p(wide, deep), p(wide, 0)]
    }), { weight: i % 2 ? 'edge' : 'contour', crease: 14 })
  }
  s.at([0, 7.5, FAR], () => s.lathe([[1.2, 0.2], [1.2, 0], [0.8, -0.12], [0.8, 0.2]], { weight: 'contour', open: true, sides: SIDES * 2 }))
  s.pane('glass', new THREE.CircleGeometry(0.82, SIDES * 2).rotateX(Math.PI / 2).translate(0, 7.62, FAR))
  // rings and marks on the floor, like a dial
  s.at([0, 0.006, FAR], () => {
    for (const [r, w] of [[4.2, 'detail'], [6.6, 'hair'], [6.9, 'hair']] as const) s.ring(r, 0, w, 0, Math.PI * 2, 120)
    s.around(72, (i) => s.line([[0, 0, 6.6], [0, 0, i % 6 ? 6.72 : 6.9]], 'hair'))
    s.around(12, () => s.line([[0, 0, 4.2], [0, 0, 6.6]], 'hair'))
  })
  // turned so that it shows its side both to the lobby and to whoever stands in here
  const size = 1.3, turn = -1.65, c = Math.cos(turn), n = Math.sin(turn)
  s.at([1.6 - (PIVOT.x * c + PIVOT.z * n) * size, 0, FAR - 1 - (PIVOT.z * c - PIVOT.x * n) * size], () => telescope(s), [0, turn, 0], size)
  s.at([0, 0, FAR], () => console_(s, 1.15, 2.5))
  // the doorway: a lock that carries the opening from the lobby through the dome
  const face = -4.5, outer = archway(8.4, 7, 2.9), arch = GATES.upcoming.shape
  s.at([0, 0, face], () => {
    // around the opening, from its lower left corner over the top to its lower right one
    s.solid(new THREE.ShapeGeometry(new THREE.Shape([...outer, ...[...arch].reverse()].map(([x, y]) => new THREE.Vector2(x, y)))), { weight: 'contour', open: true })
    for (let i = 0; i + 1 < outer.length; i++) {
      const [ax, ay] = outer[i], [bx, by] = outer[i + 1]
      s.sheet((u, v) => V(ax + (bx - ax) * u, ay + (by - ay) * u, (face + 0.6) * v), 1, 1, { silent: true })
    }
    frame(s, arch, -face - 0.6, { standing: false, wide: 0.3, out: 0.16 })
  }, [0, Math.PI, 0])
  return s.build()
}
