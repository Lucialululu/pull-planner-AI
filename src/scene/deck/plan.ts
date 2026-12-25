import * as THREE from 'three'

/**
 * The room from above, walked from the front left corner around the back to the
 * front right one: two side walls, two slanted walls and the back wall with the
 * window. The floor is y = 0 and we look towards -z.
 */
export const PLAN: [number, number][] = [[-12.8, 14], [-12.8, 0.5], [-7.2, -8.2], [7.2, -8.2], [12.8, 0.5], [12.8, 14]]
export const LEFT = 1, BACK = 2, RIGHT = 3
export const HEIGHT = 5.9

/** The wall from floor to ceiling: how far it lies outside the plan, and how high. */
export const WALL: [number, number][] = [[0, 0], [0.66, 0.7], [0.66, 1.0], [0.95, 3.2], [-0.35, 5.2], [-2.4, HEIGHT]]

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
const normals = PLAN.slice(1).map(([x, z], i) => {
  const d = new THREE.Vector2(x - PLAN[i][0], z - PLAN[i][1]).normalize()
  return new THREE.Vector2(d.y, -d.x)
})
/** Which way the corners move when the plan grows by one. */
const spread = PLAN.map((_, i) => {
  const a = normals[Math.max(0, i - 1)], b = normals[Math.min(normals.length - 1, i)]
  return a.clone().add(b).divideScalar(1 + a.dot(b))
})
/** A corner of the plan, moved outwards, at a height. */
export const corner = (i: number, out: number, y: number) => V(PLAN[i][0] + spread[i].x * out, y, PLAN[i][1] + spread[i].y * out)
export const outwards = (i: number) => V(spread[i].x, 0, spread[i].y)

export const wallLength = (i: number) => Math.hypot(PLAN[i + 1][0] - PLAN[i][0], PLAN[i + 1][1] - PLAN[i][1])
/** A spot in front of a wall, facing the room: `along` counts from the middle of the wall to the right, `off` into the room. */
export function before(i: number, along: number, off: number) {
  const n = normals[i]
  const mx = (PLAN[i][0] + PLAN[i + 1][0]) / 2, mz = (PLAN[i][1] + PLAN[i + 1][1]) / 2
  return { x: mx - n.y * along - n.x * off, z: mz + n.x * along - n.y * off, turn: Math.atan2(-n.x, -n.y) }
}
