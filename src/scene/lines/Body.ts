import * as THREE from 'three'
import type { Sketch, Solid, Weight } from './Sketch'

const V = (x: number, y: number, z = 0) => new THREE.Vector3(x, y, z)
const range = (a: number, b: number, n: number) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n)
const lerp = THREE.MathUtils.lerp

/** A faceted body: a closed ring of points at each station along z. */
export class Body {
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
export function slab(s: Sketch, outline: [number, number][], thick: number, bevel: number, o: Solid = {}) {
  const c = outline.reduce((a, [x, z]) => a.add(V(x, 0, z)), V(0, 0)).divideScalar(outline.length)
  const loop = (y: number, inset: number) => outline.map(([x, z]) => {
    const p = V(x, 0, z)
    const d = c.clone().sub(p)
    return p.addScaledVector(d.normalize(), inset).setY(y)
  })
  s.loft([loop(-thick / 2, bevel), loop(-thick * 0.12, 0), loop(thick * 0.12, 0), loop(thick / 2, bevel)], { weight: 'edge', crease: 12, ...o })
}
