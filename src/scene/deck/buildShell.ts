import * as THREE from 'three'
import { Sketch, type Weight } from '../lines/Sketch'
import { loopBand } from './parts'
import { BACK, corner, HEIGHT, outwards, PLAN, WALL, wallLength } from './plan'

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
/** The window fills the back wall from here to its right corner. */
export const WINDOW = -0.85

/** Splits a long line, so it can fade with distance. */
export function long(s: Sketch, a: THREE.Vector3, b: THREE.Vector3, weight: Weight) {
  const n = Math.max(1, Math.round(a.distanceTo(b) / 1.4))
  s.line(Array.from({ length: n + 1 }, (_, i) => a.clone().lerp(b, i / n)), weight)
}
const loop = (points: THREE.Vector3[], s: Sketch, weight: Weight) => points.forEach((p, i) => long(s, p, points[(i + 1) % points.length], weight))
const eight = (r: number, y: number, z: number) => Array.from({ length: 8 }, (_, i) => { const a = ((i + 0.5) / 8) * Math.PI * 2; return V(Math.sin(a) * r, y, z + Math.cos(a) * r) })

/** A post that follows a wall from the sill to the ceiling. `at` gives the wall's surface for an offset and a height. */
function post(s: Sketch, at: (out: number, y: number) => THREE.Vector3, out: THREE.Vector3, half: number, deep: number, from = 0) {
  const side = V(-out.z, 0, out.x).normalize()
  const rows = WALL.slice(from)
  s.loft(rows.map(([d, y], i) => {
    const a = rows[Math.max(0, i - 1)], b = rows[Math.min(rows.length - 1, i + 1)]
    // into the room, as (inwards, up); level where it stands on the floor
    const n = i || from ? new THREE.Vector2(b[1] - a[1], a[0] - b[0]).normalize() : new THREE.Vector2(1, 0)
    const p = (w: number, k: number) => at(d - n.x * k, y - n.y * k).addScaledVector(side, w)
    return [p(-half, -0.05), p(half, -0.05), p(half, deep * 0.55), p(half * 0.45, deep), p(-half * 0.45, deep), p(-half, deep * 0.55)]
  }), { weight: 'contour', crease: 20 })
}

export function buildShell() {
  const s = new Sketch()
  for (let i = 0; i + 1 < PLAN.length; i++) {
    const n = Math.round(wallLength(i) / 1.4)
    for (let j = 0; j + 1 < WALL.length; j++) {
      const [d0, y0] = WALL[j], [d1, y1] = WALL[j + 1]
      const row = (k: number, u: number) => corner(i, k ? d1 : d0, k ? y1 : y0).lerp(corner(i + 1, k ? d1 : d0, k ? y1 : y0), u)
      if (i !== BACK || j < 2) s.sheet((u, v) => row(0, u).lerp(row(1, u), v), n, 1, { weight: 'edge' })
      else {
        // the solid part of the back wall, then the window
        const cut = (k: number, u: number, x0: number | null, x1: number | null) => { const a = row(k, 0), b = row(k, 1); if (x0 !== null) a.x = x0; if (x1 !== null) b.x = x1; return a.lerp(b, u) }
        s.sheet((u, v) => cut(0, u, null, WINDOW).lerp(cut(1, u, null, WINDOW), v), 5, 1, { weight: 'edge' })
        s.sheet((u, v) => cut(0, u, WINDOW, null).lerp(cut(1, u, WINDOW, null), v), 8, 1, 'glass')
      }
    }
    // light along the foot of the wall
    const strip = (d0: number, y0: number, d1: number, y1: number, gap: number) => s.sheet((u, v) => {
      const a = corner(i, d0, y0).lerp(corner(i, d1, y1), v), b = corner(i + 1, d0, y0).lerp(corner(i + 1, d1, y1), v)
      const l = a.distanceTo(b), t = gap / l
      return a.lerp(b, t + (1 - 2 * t) * u)
    }, 24, 1, 'ember')
    strip(0.25, 0.28, 0.3, 0.335, 0.55)
  }
  const top = WALL[WALL.length - 1][0]
  // the edge of the window against the ceiling and the sill
  long(s, corner(BACK, WALL[2][0], WALL[2][1]).setX(WINDOW), corner(BACK + 1, WALL[2][0], WALL[2][1]), 'edge')
  long(s, corner(BACK, top, HEIGHT).setX(WINDOW), corner(BACK + 1, top, HEIGHT), 'edge')

  // posts: one in each corner, one where the window begins and one that divides it
  for (let i = 1; i < PLAN.length - 1; i++) post(s, (d, y) => corner(i, d, y), outwards(i), 0.17, 0.36)
  const back = PLAN[BACK][1]
  for (const x of [WINDOW, 0.3]) post(s, (d, y) => V(x, y, back - d), V(0, 0, -1), x === WINDOW ? 0.14 : 0.09, x === WINDOW ? 0.3 : 0.22, 2)

  // floor and ceiling
  const flat = (out: number, y: number) => {
    const g = new THREE.ShapeGeometry(new THREE.Shape(PLAN.map((_, i) => { const p = corner(i, out, y); return new THREE.Vector2(p.x, -p.z) })))
    s.solid(g.rotateX(-Math.PI / 2).translate(0, y, 0), { silent: true, open: true })
  }
  flat(0, 0)
  flat(top, HEIGHT)
  // the open end behind us; only seen from outside while arriving
  for (const i of [0, PLAN.length - 1]) s.line(WALL.map(([d, y]) => corner(i, d, y)), 'section')
  s.line([corner(0, 0, 0), corner(PLAN.length - 1, 0, 0)], 'section').line([corner(0, top, HEIGHT), corner(PLAN.length - 1, top, HEIGHT)], 'section')

  // a low stage in the middle of the floor
  s.loft([eight(1.95, 0, 0.5), eight(1.85, 0.08, 0.5)], { weight: 'edge', crease: 12 })
  loopBand(s, eight(1.55, 0.088, 0.5), eight(1.595, 0.088, 0.5))

  // the skylight, set into the ceiling, and beams from it to the side walls
  const ring = (r: number, y: number) => eight(r, y, 2.1)
  const lip = [ring(2.35, HEIGHT - 0.004), ring(2.2, HEIGHT - 0.16), ring(1.9, HEIGHT - 0.16), ring(1.82, HEIGHT - 0.02)]
  for (let i = 0; i + 1 < lip.length; i++) for (let j = 0; j < 8; j++) {
    const m = (j + 1) % 8
    s.sheet((u, v) => lip[i][j].clone().lerp(lip[i][m], u).lerp(lip[i + 1][j].clone().lerp(lip[i + 1][m], u), v), 1, 1, { silent: true })
  }
  loop(lip[1], s, 'contour'); loop(lip[2], s, 'edge')
  loopBand(s, ring(2.03, HEIGHT - 0.168), ring(2.075, HEIGHT - 0.168))
  const sky = new THREE.ShapeGeometry(new THREE.Shape(lip[3].map((p) => new THREE.Vector2(p.x, -p.z))))
  s.pane('glass', sky.rotateX(-Math.PI / 2).translate(0, HEIGHT - 0.02, 0))
  for (const [k, i] of [[5, 1], [2, 4]] as const) {
    const a = lip[1][k].clone().setY(HEIGHT), b = corner(i, top, HEIGHT)
    const side = V(-(b.z - a.z), 0, b.x - a.x).normalize().multiplyScalar(0.09)
    const cut = (p: THREE.Vector3) => [p.clone().add(side), p.clone().sub(side), p.clone().sub(side).setY(HEIGHT - 0.14), p.clone().add(side).setY(HEIGHT - 0.14)]
    const steps = Math.round(a.distanceTo(b) / 1.4)
    s.loft(Array.from({ length: steps + 1 }, (_, q) => cut(a.clone().lerp(b, q / steps))), { weight: 'edge', crease: 12 })
  }
  return s.build()
}
