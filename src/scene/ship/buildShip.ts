import * as THREE from 'three'
import { Sketch, type Solid, type Weight } from '../lines/Sketch'

type P = [number, number, number]
const V = (x: number, y: number, z = 0) => new THREE.Vector3(x, y, z)
const range = (a: number, b: number, n: number) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n)
const lerp = THREE.MathUtils.lerp

/**
 * The ship: a long hull with a forked prow, wings that sweep forward to two
 * outrigger engines, fins cut like sickles, and the glass observatory on its
 * back. The nose points along +z, up is +y. About 13 units long.
 */

/** A faceted body: a closed ring of points at each station along z. */
class Body {
  private stations: { z: number; ring: THREE.Vector3[] }[]
  constructor(stations: { z: number; ring: [number, number][] }[]) {
    this.stations = stations.map(({ z, ring }) => ({ z, ring: ring.map(([x, y]) => V(x, y, z)) }))
  }
  get n() {
    return this.stations[0].ring.length
  }
  /** A point on the skin: `u` counts corners around the ring, `out` lifts it off the surface. */
  at(z: number, u: number, out = 0): THREE.Vector3 {
    const s = this.stations
    let i = 0
    while (i < s.length - 2 && z < s[i + 1].z) i++
    const t = THREE.MathUtils.clamp((z - s[i].z) / (s[i + 1].z - s[i].z), 0, 1)
    const j = Math.floor(u)
    const wrap = (k: number) => ((k % this.n) + this.n) % this.n
    const corner = (k: number) => s[i].ring[wrap(k)].clone().lerp(s[i + 1].ring[wrap(k)], t)
    const a = corner(j)
    const b = corner(j + 1)
    const p = a.clone().lerp(b, u - j)
    if (out) {
      const along = s[i + 1].ring[wrap(j)].clone().sub(s[i].ring[wrap(j)])
      const n = b.sub(a).cross(along).normalize()
      const c = corner(0).add(corner(this.n >> 1)).multiplyScalar(0.5)
      if (n.dot(p.clone().sub(c)) < 0) n.negate()
      p.addScaledVector(n, out)
    }
    return p
  }
  draw(s: Sketch, o: Solid) {
    s.loft(this.stations.map((q) => q.ring), { crease: 9, ...o })
  }
  /** A line over the skin through [z, u] corners, following its bends. */
  seam(s: Sketch, corners: [number, number][], weight: Weight = 'detail', closed = false, out = 0.006) {
    const pts: THREE.Vector3[] = []
    for (let i = 0; i < corners.length - (closed ? 0 : 1); i++) {
      const [z0, u0] = corners[i]
      const [z1, u1] = corners[(i + 1) % corners.length]
      for (const t of range(0, 1, 10).slice(0, -1)) pts.push(this.at(lerp(z0, z1, t), lerp(u0, u1, t), out))
    }
    if (!closed) pts.push(this.at(...corners[corners.length - 1], out))
    s.line(pts, weight, closed)
  }
  /** A raised plate lying on one facet. */
  plate(s: Sketch, corners: [number, number][], lift = 0.035, weight: Weight = 'edge') {
    s.loft([0, lift].map((l) => corners.map(([z, u]) => this.at(z, u, l))), { weight, crease: 20 })
  }
  /** A patch of the skin that shows the cosmos, with an outline. */
  pane(s: Sketch, name: string, z0: number, z1: number, u0: number, u1: number, outline: Weight | null = 'detail', skew = 0) {
    s.sheet((a, b) => this.at(lerp(z0, z1, a) + skew * b, lerp(u0, u1, b), 0.008), 6, 2, name)
    if (outline) this.seam(s, [[z0, u0], [z1, u0], [z1 + skew, u1], [z0 + skew, u1]], outline, true, 0.012)
  }
}

/** A flat part with bevelled edges, drawn from its outline in the xz plane. */
function slab(s: Sketch, outline: [number, number][], thick: number, bevel: number, o: Solid = {}) {
  const c = outline.reduce((a, [x, z]) => a.add(V(x, 0, z)), V(0, 0)).divideScalar(outline.length)
  const loop = (y: number, inset: number) => outline.map(([x, z]) => {
    const p = V(x, 0, z)
    const d = c.clone().sub(p)
    return p.addScaledVector(d.normalize(), inset).setY(y)
  })
  s.loft([loop(-thick / 2, bevel), loop(-thick * 0.12, 0), loop(thick * 0.12, 0), loop(thick / 2, bevel)], { weight: 'edge', crease: 12, ...o })
}

// ---------------------------------------------------------------- the hull

const hullRing = (w: number, h: number, b: number, flat = 0.34): [number, number][] => {
  const half: [number, number][] = [[w * flat, h], [w * 0.74, h * 0.6], [w, 0], [w * 0.7, -b * 0.72], [w * 0.3, -b]]
  return [...half, ...half.map(([x, y]) => [-x, y] as [number, number]).reverse()]
}
const hull = new Body([
  { z: 4.3, ring: hullRing(0.34, 0.15, 0.14, 0.4) },
  { z: 3.1, ring: hullRing(0.45, 0.32, 0.24) },
  { z: 1.9, ring: hullRing(0.6, 0.56, 0.34) },
  { z: 0.5, ring: hullRing(0.86, 0.68, 0.44) },
  { z: -1.6, ring: hullRing(1.02, 0.72, 0.5) },
  { z: -3.3, ring: hullRing(0.9, 0.62, 0.44) },
  { z: -4.4, ring: hullRing(0.66, 0.44, 0.32) },
])
/** The same place on the other side of the hull. */
const other = (u: number) => 9 - u

/** Where the leader line of the Board button arrives: a round hatch near the shoulder. */
const DOOR: [number, number] = [2.42, 0.5]
export const PORT = hull.at(...DOOR, 0.09)

function fuselage(s: Sketch) {
  hull.draw(s, { weight: 'contour' })
  for (const m of [(u: number) => u, other]) {
    // armour over the shoulders, with cut corners
    hull.plate(s, [[1.75, m(0.12)], [1.55, m(0.9)], [0.72, m(0.9)], [0.62, m(0.12)]])
    hull.plate(s, [[-1.75, m(0.1)], [-1.75, m(0.9)], [-2.7, m(0.9)], [-3.1, m(0.62)], [-3.1, m(0.1)]])
    hull.plate(s, [[2.95, m(0.16)], [2.85, m(0.88)], [2.02, m(0.88)], [2.02, m(0.16)]], 0.025, 'detail')
    // flank: panels, and rows of lit windows that give the ship its size
    for (const z of [2.6, 1.9, 0.5, -0.55, -1.6, -2.5, -3.3]) hull.seam(s, [[z, m(1.02)], [z, m(1.98)]], 'hair')
    hull.seam(s, [[4.1, m(1.5)], [2.2, m(1.62)], [-4.2, m(1.62)]], 'detail')
    for (let i = 0; i < 24; i++) {
      const z = 1.65 - i * 0.185
      if (i % 8 !== 7) hull.pane(s, 'windows', z, z - 0.105, m(1.24), m(1.46), 'hair')
    }
    // ember markings
    hull.pane(s, 'ember', -3.2, -4.2, m(0.14), m(0.86), 'detail')
    hull.pane(s, 'ember', 1.98, 1.84, m(0.06), m(1.96), 'hair', 0)
    // cooling slots near the tail
    for (let i = 0; i < 7; i++) hull.seam(s, [[-2.0 - i * 0.12, m(0.3)], [-2.0 - i * 0.12, m(0.72)]], 'detail', false, 0.042)
    // finer work: access panels, small thrusters, seams between plates
    for (const [z0, z1, u0, u1] of [[-0.75, -1.2, 0.35, 0.8], [0.35, -0.1, 0.55, 0.9], [-2.75, -3.05, 1.1, 1.45], [3.0, 2.72, 1.12, 1.44], [2.2, 1.98, 1.1, 1.4], [3.95, 3.45, 0.3, 0.8]])
      hull.seam(s, [[z0, m(u0)], [z1, m(u0)], [z1, m(u1)], [z0, m(u1)]], 'detail', true)
    for (const [z, u] of [[3.3, 1.3], [-3.7, 1.35], [-3.95, 1.35]]) {
      const q = hull.at(z, m(u))
      const n = hull.at(z, m(u), 1).sub(q).normalize()
      s.with(new THREE.Matrix4().compose(q, new THREE.Quaternion().setFromUnitVectors(V(0, 1), n), V(1, 1, 1)), () => { s.drum(0.06, 0.05, 0.04, { weight: 'detail', sides: 18 }); s.ring(0.028, 0.042, 'hair', 0, Math.PI * 2, 18) })
    }
    hull.seam(s, [[1.35, m(0.32)], [0.98, m(0.32)], [0.98, m(0.7)], [1.35, m(0.7)]], 'hair', true, 0.041)
    for (let i = 0; i < 4; i++) hull.seam(s, [[0.9 - i * 0.05, m(0.3)], [0.9 - i * 0.05, m(0.72)]], 'hair', false, 0.041)
    // belly panels
    for (const z of [2.4, 0.9, -0.8, -2.4]) hull.seam(s, [[z, m(2.05)], [z, m(3.95)]], 'hair')
  }
  // collar where the prow splits
  s.loft([[4.02, 1.06], [4.1, 1.16], [4.34, 1.16], [4.4, 1.04]].map(([z, k]) => range(0, 9, 9).map((u) => hull.at(Math.max(z, 4.3 - (4.3 - z)), u).multiply(V(k, k * 1.12, 0)).setZ(z))), { weight: 'edge', crease: 14 })
  // seams across the back
  for (const z of [3.1, 0.5, -1.62, -3.16]) hull.seam(s, [[z, -1], [z, 0]], 'detail')

  // hatch where visitors come in
  const up = hull.at(...DOOR, 1).sub(hull.at(...DOOR)).normalize()
  s.with(new THREE.Matrix4().compose(hull.at(...DOOR, 0.02), new THREE.Quaternion().setFromUnitVectors(V(0, 1), up), V(1, 1, 1)), () => {
    s.drum(0.115, 0.1, 0.05, { weight: 'edge', sides: 28 })
    s.ring(0.065, 0.052, 'detail', 0, Math.PI * 2, 28)
  })

  // pilot house: faceted glass set into the nose
  const glass = [
    { z: 3.62, w: 0.06, y: 0.27 }, { z: 3.2, w: 0.17, y: 0.44 }, { z: 2.7, w: 0.2, y: 0.55 }, { z: 2.1, w: 0.13, y: 0.57 },
  ]
  const cabin = new Body(glass.map(({ z, w, y }) => ({ z, ring: [[w * 0.45, y], [w, y - 0.09], [w * 1.1, y - 0.3], [-w * 1.1, y - 0.3], [-w, y - 0.09], [-w * 0.45, y]] })))
  cabin.draw(s, { weight: 'edge' })
  for (const [z0, z1] of [[3.54, 3.24], [3.16, 2.74], [2.66, 2.3]]) for (const [a, b] of [[0.12, 0.9], [4.88, 4.1], [5.12, 5.88]]) cabin.pane(s, 'windows', z0, z1, a, b, 'hair')
}

/** The observatory: a long glass dome with ribs, sitting in a collar on the back. */
function observatory(s: Sketch) {
  s.at([0, 0.66, -0.55], () => {
    const base = (k: number) => range(0, Math.PI * 2, 40).slice(0, -1).map((a) => [Math.sin(a) * 0.5 * k, Math.cos(a) * 0.98 * k] as const)
    s.loft([[1.16, -0.05], [1.16, 0.05], [1.04, 0.1]].map(([k, y]) => base(k).map(([x, z]) => V(x, y, z))), { weight: 'edge', crease: 25 })
    const shell = (a: number, e: number, k = 1) => V(Math.sin(a) * 0.49 * Math.cos(e) * k, 0.08 + 0.46 * Math.sin(e) * k, Math.cos(a) * 0.96 * Math.cos(e) * k)
    s.sheet((u, v) => shell(u * Math.PI * 2, (v * Math.PI) / 2, 0.985), 40, 12, 'dome')
    s.sheet((u, v) => shell(u * Math.PI * 2, (v * Math.PI) / 2, 0.97), 40, 12, { silent: true })
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2
      s.loft(range(0, 1.4, 10).map((e) => [[-0.014, 0.98], [0.014, 0.98], [0.014, 1.04], [-0.014, 1.04]].map(([d, k]) => shell(a, e, k).add(V(Math.cos(a) * d, 0, -Math.sin(a) * d)))), { weight: 'detail', crease: 40 })
    }
    for (const e of [0.5, 0.95]) s.line(range(0, Math.PI * 2, 48).slice(0, -1).map((a) => shell(a, e, 1.01)), 'detail', true)
    s.at([0, 0.53, 0], () => s.lathe([[0.1, -0.02], [0.12, 0.03], [0.05, 0.07], [0.012, 0.1], [0.01, 0.42], [0, 0.42]], { weight: 'edge', sides: 20 }))
  })
}

/** Two long tines with a glowing gap between them. */
function prow(s: Sketch) {
  for (const side of [1, -1]) {
    const ring = (x: number, w: number, h: number): [number, number][] => [[x + w * 0.5, h], [x + w, 0], [x + w * 0.4, -h * 0.9], [x - w * 0.55, -h * 0.8], [x - w * 0.6, h * 0.75]].map(([a, b]) => [a * side, b])
    const tine = new Body([
      { z: 8.0, ring: ring(0.07, 0.012, 0.012) },
      { z: 6.6, ring: ring(0.1, 0.05, 0.05) },
      { z: 5.2, ring: ring(0.145, 0.085, 0.085) },
      { z: 4.0, ring: ring(0.19, 0.14, 0.15) },
    ])
    tine.draw(s, { weight: 'contour' })
    for (const z of [4.7, 5.25, 5.9]) tine.seam(s, [[z, 0], [z, 1], [z, 2]], 'detail')
    tine.seam(s, [[4.35, 0.5], [6.4, 0.5]], 'hair')
    // cuffs that clasp the tines
    for (const [z, k] of [[4.95, 0.115], [5.75, 0.085]]) s.at([0.128 * side, 0, z], () => s.box(k * 2, k * 2.1, 0.13, { weight: 'edge' }))
  }
  s.sheet((u, v) => V(lerp(-0.05, 0.05, u) * (1 - v * 0.6), 0.005, lerp(4.3, 7.2, v)), 1, 12, 'ember')
}

// ---------------------------------------------------------------- the wings

const WING: [number, number][] = [[0.7, 0.7], [1.25, 0.25], [3.22, 1.35], [3.4, 1.1], [3.4, -0.75], [2.5, -1.2], [1.75, -2.5], [0.7, -3.2]]

/** A curved blade: wide at the root, bent back to a point. Root along z, height along x. */
function sickle(s: Sketch, height: number, root: number, sweep: number, o: Solid = {}, seams = true) {
  const lead = (t: number) => [height * t, root / 2 - sweep * Math.pow(t, 1.9)] as [number, number]
  const trail = (t: number) => [height * t, -root / 2 - (sweep - root) * Math.pow(t, 1.25) - root * 0.38 * Math.sin(Math.PI * t) * -1] as [number, number]
  const n = 14
  const section = (t: number) => {
    const [x, a] = lead(t)
    const [, b] = trail(t)
    const d = 0.05 * (1 - t) + 0.006
    return [V(x, 0, a), V(x, d, lerp(a, b, 0.35)), V(x, 0, b), V(x, -d, lerp(a, b, 0.35))]
  }
  s.loft(range(0, 0.995, n).map(section), { weight: 'contour', crease: 8, ...o })
  if (!seams) return
  for (const y of [1, -1]) {
    const on = (t: number, k: number) => { const q = section(t); const m = q[y > 0 ? 1 : 3]; return k < 0.35 ? q[0].clone().lerp(m, k / 0.35) : m.clone().lerp(q[2], (k - 0.35) / 0.65) }
    for (const t of [0.22, 0.45, 0.68]) s.line([on(t, 0.04), on(t, 0.35), on(t, 0.96)].map((p) => p.add(V(0, 0.004 * y))), 'hair')
    s.line(range(0.05, 0.8, 10).map((t) => on(t, 0.72).add(V(0, 0.004 * y))), 'detail')
    // ember band near the root
    s.sheet((u, v) => on(lerp(0.27, 0.4, u), lerp(0.04, 0.68, v)).add(V(0, 0.006 * y)), 3, 6, 'ember')
  }
}

function wing(s: Sketch) {
  s.at([0, -0.02, 0], () => {
    slab(s, WING, 0.26, 0.13, { weight: 'contour' })
    const y = 0.134
    const line = (pts: [number, number][], w: Weight, closed = false) => s.line(pts.map(([x, z]) => V(x, y, z)), w, closed)
    // second layer of armour, stepped back from the edge
    s.at([0, 0.16, 0], () => slab(s, [[1.05, -0.08], [1.3, -0.08], [2.62, 0.68], [2.8, 0.55], [2.8, -0.35], [2.2, -0.9], [1.55, -1.95], [1.05, -2.3]], 0.1, 0.05))
    line([[3.0, 1.12], [3.0, -0.85]], 'detail')
    line([[1.2, -2.6], [2.3, -1.1]], 'hair')
    line([[1.35, 0.2], [2.95, 1.09]], 'hair')
    for (let i = 0; i < 5; i++) line([[3.04, 0.7 - i * 0.28], [3.2, 0.7 - i * 0.28]], 'hair')
    for (const [x, z] of [[1.6, -2.35], [1.95, -1.88], [2.3, -1.38]]) line([[x, z], [x - 0.22, z + 0.26]], 'detail')
    const top = 0.216
    const on = (pts: [number, number][], w: Weight, closed = false) => s.line(pts.map(([x, z]) => V(x, top, z)), w, closed)
    on([[1.75, 0.1], [1.75, -1.45]], 'detail')
    on([[2.25, 0.38], [2.25, -0.75]], 'hair')
    on([[2.55, 0.52], [2.55, -0.52]], 'hair')
    on([[1.3, -1.0], [1.66, -0.8], [1.66, -1.3], [1.3, -1.62]], 'detail', true)
    on([[2.32, -0.1], [2.5, 0], [2.5, -0.4], [2.32, -0.58]], 'detail', true)
    on([[1.12, -0.72], [2.74, 0.05]], 'hair')
    on([[1.85, -0.22], [2.15, -0.08], [2.15, -0.5], [1.85, -0.64]], 'detail', true)
    for (let i = 0; i < 6; i++) on([[1.86, -0.74 - i * 0.065], [2.12, -0.61 - i * 0.065]], 'hair')
    // the stripe that runs out to the engine
    s.sheet((u, v) => V(lerp(1.2, 2.7, u), top + 0.004, lerp(-0.4, 0.4, u) + v * 0.17), 8, 1, 'ember')
    on([[1.2, -0.4], [2.7, 0.4], [2.7, 0.57], [1.2, -0.23]], 'detail', true)
    // running lights along the front edge
    for (let i = 0; i < 6; i++) s.at([1.55 + i * 0.25, 0.14, 0.31 + i * 0.139], () => s.pane('windows', new THREE.PlaneGeometry(0.13, 0.035).rotateX(-Math.PI / 2).rotateY(-0.51)))
  })

  // engine block at the root, breathing in through a slanted mouth
  const block = new Body([
    { z: 0.62, ring: [[1.32, 0.3], [1.4, 0.12], [0.8, 0.12], [0.72, 0.42]] },
    { z: 0.1, ring: [[1.36, 0.5], [1.48, 0.12], [0.78, 0.12], [0.72, 0.6]] },
    { z: -2.4, ring: [[1.2, 0.5], [1.34, 0.12], [0.7, 0.12], [0.7, 0.62]] },
    { z: -3.5, ring: [[0.98, 0.34], [1.06, 0.1], [0.66, 0.1], [0.66, 0.42]] },
  ])
  block.draw(s, { weight: 'edge' })
  for (const z of [-0.5, -1.3, -2.4]) block.seam(s, [[z, 3.05], [z, 3.95]], 'detail')
  block.plate(s, [[-0.62, 3.15], [-0.62, 3.85], [-1.18, 3.85], [-1.18, 3.15]], 0.03, 'detail')
  for (let i = 0; i < 6; i++) block.seam(s, [[-1.5 - i * 0.12, 3.2], [-1.5 - i * 0.12, 3.8]], 'hair')
  s.line([V(0.79, 0.4, 0.635), V(0.86, 0.16, 0.635), V(1.33, 0.16, 0.635), V(1.27, 0.29, 0.635)], 'detail', true)
  for (const t of [0.3, 0.6]) s.line([V(lerp(0.79, 1.27, t), lerp(0.4, 0.29, t), 0.636), V(lerp(0.86, 1.33, t), 0.16, 0.636)], 'hair')
}

export const NACELLE: P = [3.62, 0, -2.75]

/** The outrigger engine at the wing tip. */
function outrigger(s: Sketch) {
  s.at([NACELLE[0], 0, 0], () => {
    const ring = (w: number, h: number, y = 0): [number, number][] => [[w * 0.45, h + y], [w, h * 0.45 + y], [w, -h * 0.5 + y], [w * 0.5, -h + y], [-w * 0.5, -h + y], [-w, -h * 0.5 + y], [-w, h * 0.45 + y], [-w * 0.45, h + y]]
    const body = new Body([
      { z: 3.3, ring: ring(0.07, 0.07, -0.05) },
      { z: 2.5, ring: ring(0.2, 0.22, -0.02) },
      { z: 1.3, ring: ring(0.36, 0.38) },
      { z: -0.9, ring: ring(0.44, 0.46) },
      { z: -2.1, ring: ring(0.4, 0.42) },
      { z: -2.75, ring: ring(0.3, 0.32) },
    ])
    body.draw(s, { weight: 'contour' })
    for (const z of [2.5, 1.9, 1.3, 0.1, -0.9, -1.65]) body.seam(s, [[z, -1], [z, 0], [z, 1], [z, 2], [z, 3]], z === 1.3 || z === -0.9 ? 'detail' : 'hair')
    for (const z of [1.9, 0.1]) body.seam(s, [[z, 4], [z, 7]], 'hair')
    // armour on the top and shoulders
    body.plate(s, [[1.15, 7.12], [1.15, 7.88], [0.25, 7.88], [0.25, 7.12]])
    body.plate(s, [[-0.05, 7.12], [-0.05, 7.88], [-0.8, 7.88], [-0.8, 7.12]])
    for (const [a, b] of [[0.12, 0.88], [6.88, 6.12]]) {
      body.plate(s, [[1.15, a], [1.0, b], [-0.05, b], [-0.05, a]], 0.03, 'detail')
      body.pane(s, 'ember', -1.0, -1.22, a - Math.sign(b - a) * 0.1, b, 'detail')
      body.pane(s, 'ember', -1.32, -1.4, a - Math.sign(b - a) * 0.1, b, null)
    }
    body.pane(s, 'ember', -1.0, -1.22, 7, 8, 'detail')
    body.pane(s, 'ember', -1.32, -1.4, 7, 8, null)
    for (let i = 0; i < 6; i++) body.pane(s, 'windows', 1.0 - i * 0.16, 0.91 - i * 0.16, 1.3, 1.62, 'hair')
    for (let i = 0; i < 5; i++) body.seam(s, [[-0.2 - i * 0.1, 7.3], [-0.2 - i * 0.1, 7.7]], 'hair', false, 0.042)
    // ribbed casing ahead of the nozzle, and small lids
    for (let i = 0; i < 7; i++) body.seam(s, [[-1.75 - i * 0.07, -1], [-1.75 - i * 0.07, 0], [-1.75 - i * 0.07, 1], [-1.75 - i * 0.07, 2]], 'hair')
    for (const [a, b] of [[0.2, 0.8], [6.8, 6.2], [7.2, 7.8]]) { body.seam(s, [[1.8, a], [1.45, a], [1.45, b], [1.8, b]], 'detail', true); body.seam(s, [[-0.88, a], [-0.94, b]], 'hair') }
    body.seam(s, [[2.4, 7.5], [1.95, 7.5]], 'hair')
    // long sensor booms under the nose
    for (const x of [-0.11, 0.11]) {
      s.bar([x, -0.2, 1.6], [x, -0.12, 3.55], 0.028, { weight: 'detail', sides: 12 })
      s.bar([x, -0.12, 3.3], [x, -0.112, 3.52], 0.045, { weight: 'detail', sides: 12 })
    }
    bell(s, [0, 0, -2.7], 0.31)
    // sickle fins: a tall one leaning outwards, a small one below
    s.at([0.3, 0.26, -0.9], () => sickle(s, 2.05, 1.75, 2.2), [0, 0, 0.62])
    s.at([0.3, -0.28, -0.7], () => sickle(s, 0.95, 1.0, 1.15, { weight: 'edge' }, false), [0, 0, -0.6])
  })
}

/** An engine nozzle that opens towards the tail. */
function bell(s: Sketch, at: P, r: number) {
  s.at(at, () => {
    s.lathe([[r * 0.7, 0.12], [r * 0.82, 0], [r * 0.78, -0.12], [r, -0.5], [r * 0.93, -0.5], [r * 0.66, -0.1]], { weight: 'edge', open: true, sides: 36, crease: 24 })
    s.ring(r * 0.9, -0.3, 'detail', 0, Math.PI * 2, 36)
    s.around(14, () => s.line([[0, -0.13, r * 0.79], [0, -0.49, r * 1.003]], 'hair'))
    s.pane('engines', new THREE.CircleGeometry(r * 0.8, 28).rotateX(Math.PI / 2).translate(0, -0.24, 0))
  }, [Math.PI / 2, 0, 0])
}

function tail(s: Sketch) {
  for (const x of [-1, 1]) bell(s, [0.34 * x, 0.04, -4.38], 0.3)
  s.at([0, -0.02, -4.36], () => s.box(0.16, 0.4, 0.3, { weight: 'edge' }))
  // spine: stepped blocks between the dome and the engines
  s.at([0, 0.7, -2.0], () => {
    slab(s, [[0.2, 0.42], [0.2, -1.15], [0.1, -1.7], [-0.1, -1.7], [-0.2, -1.15], [-0.2, 0.42]], 0.16, 0.05)
    s.at([0, 0.1, -0.2], () => slab(s, [[0.11, 0.4], [0.11, -0.7], [0, -1.05], [-0.11, -0.7], [-0.11, 0.4]], 0.12, 0.04))
    for (let i = 0; i < 6; i++) s.line([[-0.12, 0.083, -0.72 - i * 0.09], [0.12, 0.083, -0.72 - i * 0.09]], 'hair')
  })
  for (const [x, z, h] of [[0.24, -2.9, 0.6], [-0.2, -3.05, 0.42]]) s.line([[x, 0.6, z], [x, 0.6 + h, z - 0.12]], 'detail')
}

/** Engine positions and sizes, for the light they give off. */
export const ENGINES: { at: P; size: number }[] = [
  { at: [0.34, 0.04, -4.7], size: 1 },
  { at: [-0.34, 0.04, -4.7], size: 1 },
  { at: [NACELLE[0], 0, -3.05], size: 1.05 },
  { at: [-NACELLE[0], 0, -3.05], size: 1.05 },
]

export function buildShip() {
  const s = new Sketch()
  fuselage(s)
  observatory(s)
  prow(s)
  tail(s)
  for (const side of [1, -1]) {
    s.at([0, 0, 0], () => {
      s.at([0, -0.06, 0], () => wing(s), [0, 0, 0.05])
      s.at([0, 0.16, 0], () => outrigger(s))
      // horns at the back, bent outwards
      s.at([0.5, 0.42, -2.9], () => sickle(s, 1.7, 1.5, 2.1), [0, 0, 0.5])
      // small forward planes
      s.at([0.42, -0.02, 2.75], () => slab(s, [[0, 0.45], [0.75, 0.05], [0.82, -0.25], [0, -0.35]], 0.06, 0.04), [0, 0, -0.12])
    }, [0, 0, 0], [side, 1, 1])
  }
  return s.build()
}
