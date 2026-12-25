import * as THREE from 'three'
import type { Sketch } from '../lines/Sketch'

type ZY = [number, number]
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)

/**
 * The shell every room shares: one section of the hull, cut open towards us.
 * x runs along the ship, the outer wall is at -z, the floor is y = 0.
 */
export const BAY = { half: 5.7, front: 3.3, height: 5.15 }

const SILL: ZY = [-3.52, 1.0]
/** The outer wall above the sill, leaning in over the room. */
const WALL: ZY[] = [SILL, [-3.62, 2.9], [-2.45, 4.62], [-0.45, 5.06]]

/** Extrudes a cross-section along the room. */
function along(s: Sketch, section: ZY[], x0: number, x1: number, weight: 'section' | 'contour' | 'edge' | 'detail' = 'contour') {
  s.loft([x0, x1].map((x) => section.map(([z, y]) => V(x, y, z))), { weight, crease: 12 })
}

/** A frame that follows the outer wall from the sill to the ceiling. */
function rib(s: Sketch, x: number, half: number, deep: number, weight: 'contour' | 'edge' | 'detail') {
  const inward = WALL.map((_, i) => {
    const a = WALL[Math.max(0, i - 1)], b = WALL[Math.min(WALL.length - 1, i + 1)]
    const d = new THREE.Vector2(b[0] - a[0], b[1] - a[1]).normalize()
    return new THREE.Vector2(d.y, -d.x)
  })
  s.loft(WALL.map(([z, y], i) => {
    const n = inward[i]
    const at = (dx: number, k: number) => V(x + dx, y + n.y * k, z + n.x * k)
    return [at(-half, -0.05), at(half, -0.05), at(half, deep * 0.55), at(half * 0.45, deep), at(-half * 0.45, deep), at(-half, deep * 0.55)]
  }), { weight, crease: 20 })
}

export function bay(s: Sketch, o: { /** what fills the outer wall */ wall: 'glass' | 'solid'; /** where frames stand */ ribs: number[] }) {
  const { half: H, front: F, height: T } = BAY
  // floor and ceiling slabs, with a crisp cut face
  along(s, [[F, 0], [-2.7, 0], [-2.85, -0.34], [F - 0.12, -0.34], [F, -0.22]], -H, H)
  along(s, [[-2.7, 0], [-3.42, 0.72], [-3.42, 1.0], [-3.9, 1.0], [-3.8, 0.6], [-2.85, -0.34]], -H, H, 'edge')
  along(s, [[-0.5, 5.02], [0.95, T], [0.95, T + 0.22], [0.82, T + 0.34], [-0.5, T + 0.26]], -H, H)
  s.line([[-H, 0, F], [H, 0, F]], 'section').line([[-H, T, 0.95], [H, T, 0.95]], 'section')

  // the outer wall
  const wall = (z: number, y: number) => (x: number) => V(x, y, z)
  for (let i = 0; i + 1 < WALL.length; i++) {
    const a = wall(...WALL[i]), b = wall(...WALL[i + 1])
    s.sheet((u, v) => a(-H + 2 * H * u).lerp(b(-H + 2 * H * u), v), 1, 1, o.wall === 'glass' ? 'glass' : { weight: 'edge' })
  }
  for (const x of o.ribs) rib(s, x, 0.1, 0.26, 'contour')

  // light strips: along the foot of the outer wall and under the ceiling edge
  s.sheet((u, v) => V(-H + 0.3 + (2 * H - 0.6) * u, 0.3 + v * 0.05, -3.0 - v * 0.05 + 0.012), 24, 1, 'ember')
  s.sheet((u, v) => V(-H + 0.3 + (2 * H - 0.6) * u, T - 0.012 - (0.5 - v * 0.05) * 0.09, 0.45 + v * 0.05), 24, 1, 'ember')

  // floor: a few long joints and one cross joint per frame
  for (const z of [-1.9, 2.3]) s.line([[-H, 0.004, z], [H, 0.004, z]], 'detail')
  for (const x of o.ribs) if (Math.abs(x) < H - 0.4) s.line([[x, 0.004, -2.7], [x, 0.004, F]], 'hair')

  // bulkheads at both ends, each with a doorway to the next room
  for (const side of [-1, 1]) {
    const shape = new THREE.Shape([[2.1, 0], [-2.7, 0], [-3.42, 0.72], ...WALL, [0.95, T]].map(([z, y]) => new THREE.Vector2(z, y)))
    const door: ZY[] = [[-1.85, 0.06], [-1.85, 2.05], [-1.4, 2.6], [-0.2, 2.6], [0.25, 2.05], [0.25, 0.06]]
    shape.holes.push(new THREE.Path(door.map(([z, y]) => new THREE.Vector2(z, y))))
    const g = new THREE.ExtrudeGeometry(shape, { depth: 0.24, bevelEnabled: false })
    // the shape is drawn in the zy plane and pushed along x
    const m = new THREE.Matrix4().makeBasis(V(0, 0, 1), V(0, 1, 0), V(side, 0, 0)).setPosition(side * H, 0, 0)
    s.with(m, () => s.solid(g, { weight: 'contour' }))
    // light around the doorway, on the room side
    const x = side * (H - 0.012)
    const grow = (k: number) => door.map(([z, y]) => V(x, y < 1 ? y : 1.3 + (y - 1.3) * k, -0.8 + (z + 0.8) * k))
    const a = grow(1.1), b = grow(1.14)
    for (let i = 0; i + 1 < door.length; i++) s.sheet((u, v) => a[i].clone().lerp(a[i + 1], u).lerp(b[i].clone().lerp(b[i + 1], u), v), 2, 1, 'ember')
    s.line(grow(1.24), 'detail')
    s.line([V(x, 3.2, -3.4), V(x, 3.2, 1.4)], 'hair')
  }
}
