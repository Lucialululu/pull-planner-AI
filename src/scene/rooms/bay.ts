import * as THREE from 'three'
import type { Sketch } from '../lines/Sketch'

type ZY = [number, number]
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)

/**
 * The shell every room shares: one section of the hull, cut open towards us.
 * x runs along the ship, the outer wall is at -z, the floor is y = 0.
 */
export const BAY = { half: 5.4, front: 3.3, height: 5.15 }
/** Floor and ceiling reach past the end walls, so the corners read as steps and never as almost-touching lines. */
const LAP = 0.5

const SILL: ZY = [-3.42, 1.0]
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
  const L = H + LAP
  along(s, [[F, 0], [-2.7, 0], [-2.85, -0.34], [F - 0.12, -0.34], [F, -0.22]], -L, L)
  along(s, [[-2.7, 0], [-3.42, 0.72], [-3.42, 1.0], [-3.9, 1.0], [-3.8, 0.6], [-2.85, -0.34]], -H - 0.12, H + 0.12, 'edge')
  along(s, [[-0.45, 5.06], [1.9, T], [1.9, T + 0.22], [1.77, T + 0.34], [-0.45, T + 0.26]], -L, L)
  s.line([[-L, 0, F], [L, 0, F]], 'section').line([[-L, T, 1.9], [L, T, 1.9]], 'section')

  // the outer wall
  const wall = (z: number, y: number) => (x: number) => V(x, y, z)
  for (let i = 0; i + 1 < WALL.length; i++) {
    const a = wall(...WALL[i]), b = wall(...WALL[i + 1])
    s.sheet((u, v) => a(-H + 2 * H * u).lerp(b(-H + 2 * H * u), v), 1, 1, o.wall === 'glass' ? 'glass' : { weight: 'edge' })
  }
  for (const x of o.ribs) rib(s, x, 0.1, 0.26, 'contour')
  // where the outer wall meets the end walls
  // and where those meet the ceiling, so no edge just stops in the air
  const top = (z: number) => 5.06 + ((z + 0.45) / 2.35) * (T - 5.06) - 0.004
  for (const side of [-1, 1]) {
    const x = side * H
    s.line(WALL.map(([z, y]) => V(x, y, z)), 'edge')
    s.line([V(x, top(-0.45), -0.45), V(x, top(0.95), 0.95), V(x + side * 0.24, top(0.95), 0.95)], 'contour')
  }

  // light strips: along the foot of the outer wall and under the ceiling edge
  s.sheet((u, v) => V(-H + 0.3 + (2 * H - 0.6) * u, 0.25 + v * 0.05, -2.95 - v * 0.05 + 0.012), 24, 1, 'ember')
  s.sheet((u, v) => V(-H + 0.3 + (2 * H - 0.6) * u, T - 0.012 - (0.5 - v * 0.05) * 0.09, 0.45 + v * 0.05), 24, 1, 'ember')

  // floor: one joint per frame
  for (const x of o.ribs) s.line([[x, 0.004, -2.7], [x, 0.004, F]], 'hair')

  // bulkheads at both ends, each with a doorway to the next room
  for (const side of [-1, 1]) {
    const shape = new THREE.Shape([[2.1, 0], [-2.7, 0], [-3.42, 0.72], ...WALL, [0.95, top(0.95)]].map(([z, y]) => new THREE.Vector2(z, y)))
    // a hatch with a raised sill, clear of the floor on all sides
    const door: ZY[] = [[-1.4, 0.5], [-1.7, 0.84], [-1.7, 2.2], [-1.35, 2.66], [-0.25, 2.66], [0.1, 2.2], [0.1, 0.84], [-0.2, 0.5]]
    shape.holes.push(new THREE.Path(door.map(([z, y]) => new THREE.Vector2(z, y))))
    const g = new THREE.ExtrudeGeometry(shape, { depth: 0.24, bevelEnabled: false })
    // the shape is drawn in the zy plane and pushed along x
    const m = new THREE.Matrix4().makeBasis(V(0, 0, 1), V(0, 1, 0), V(side, 0, 0)).setPosition(side * H, 0, 0)
    s.with(m, () => s.solid(g, { weight: 'contour' }))
    // a band of light all around it, on the room side
    const x = side * (H - 0.012)
    const grow = (k: number) => door.map(([z, y]) => V(x, 1.58 + (y - 1.58) * (1 + (k - 1) * 0.62), -0.8 + (z + 0.8) * k))
    const a = grow(1.3), b = grow(1.36)
    for (let i = 0; i < door.length; i++) {
      const n = (i + 1) % door.length
      s.sheet((u, v) => a[i].clone().lerp(a[n], u).lerp(b[i].clone().lerp(b[n], u), v), 2, 1, 'ember')
    }
  }
}
