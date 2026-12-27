import * as THREE from 'three'
import { Sketch, type Weight } from '../lines/Sketch'
import type { SpotId } from '../../state/spots'

export type P = [number, number, number]
/** A corner of an outline that lies in xy. */
export type Pt = [number, number]
export const V = (x: number, y: number, z = 0) => new THREE.Vector3(x, y, z)
export const lerp = THREE.MathUtils.lerp
export const range = (a: number, b: number, n: number) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n)
/** Dice that always fall the same way. */
export const dice = (seed: number) => () => { seed = (seed * 16807 + 11) % 2147483647; return (seed % 10007) / 10007 }

const area = (p: Pt[]) => p.reduce((s, [x, y], i) => { const [u, v] = p[(i + 1) % p.length]; return s + x * v - u * y }, 0) / 2
/** Grows (d > 0) or shrinks an outline by the same distance on every side. */
export function grow(p: Pt[], d: number): Pt[] {
  const k = area(p) > 0 ? 1 : -1, n = p.length
  const normal = (a: Pt, b: Pt): Pt => { const x = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(x, y) || 1; return [(y / l) * k, (-x / l) * k] }
  return p.map((q, i) => {
    const a = normal(p[(i + n - 1) % n], q), b = normal(q, p[(i + 1) % n]), t = 1 + a[0] * b[0] + a[1] * b[1]
    return [q[0] + (d * (a[0] + b[0])) / t, q[1] + (d * (a[1] + b[1])) / t]
  })
}

const CORNERS = { all: [1, 1, 1, 1], top: [0, 1, 1, 0], two: [0, 1, 0, 1], none: [0, 0, 0, 0] }
type Corners = keyof typeof CORNERS
/** A rectangle standing on `y` with all four corners cut, the two upper ones, or two opposite ones as on the buttons. */
export function cut(w: number, h: number, c: number, which: Corners = 'all', y = 0): Pt[] {
  const l = -w / 2, r = w / 2, o: Pt[] = [], on = CORNERS[which]
  if (on[0]) o.push([l + c, y], [l, y + c]); else o.push([l, y])
  if (on[1]) o.push([l, y + h - c], [l + c, y + h]); else o.push([l, y + h])
  if (on[2]) o.push([r - c, y + h], [r, y + h - c]); else o.push([r, y + h])
  if (on[3]) o.push([r, y + c], [r - c, y]); else o.push([r, y])
  return o
}
type Quad = [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3]
export const rect = (x: number, y: number, w: number, h: number, z = 0): Quad => [V(x, y, z), V(x + w, y, z), V(x + w, y + h, z), V(x, y + h, z)]

/** What a thing is made of. */
export const SKINS = {
  frame: { color: '#4a4948', roughness: 0.5, metalness: 0.3 },
  panel: { color: '#343437', roughness: 0.5, metalness: 0.3 },
  hull: { color: '#1f1f21', roughness: 0.6, metalness: 0.25 },
  white: { color: '#c9c5bd', roughness: 0.5, metalness: 0.05 },
  dark: { color: '#121112', roughness: 0.5, metalness: 0.3 },
  orange: { color: '#c9481c', roughness: 0.7, metalness: 0 },
  clawd: { color: '#d97757', roughness: 0.75, metalness: 0 },
}
export type Skin = keyof typeof SKINS
/** What shines by itself: a colour and how strongly. */
export const LIGHTS = {
  ember: ['#ff5f1c', 1.25], light: ['#fff0df', 2.2], ink: ['#efe9e0', 0.75], slit: ['#aeb6bf', 0.32], amber: ['#ffae52', 0.95],
  ice: ['#b9d3ea', 0.8], dim: ['#ff5f1c', 0.32], glass: ['#0d1114', 1], strip: ['#f4f1ec', 1.15],
  /** only there while the mouse points at its spot */
  rim: ['#ff7a3a', 1.7],
} satisfies Record<string, [string, number]>
export type Light = keyof typeof LIGHTS

export type Lamp = { kind: 'point' | 'spot'; at: THREE.Vector3; to?: THREE.Vector3; color: string; power: number; reach: number; angle?: number; spot: SpotId | null }
/** A place for a screen: `sheet` names what it shows, `px` how many pixels wide it is drawn. */
export type Slot = { sheet: string; seed: number; px: number; w: number; h: number; outline: Pt[]; m: THREE.Matrix4; spot: SpotId | null }

type Beam = { weight?: Weight; step?: number; slots?: boolean; lights?: boolean; clamps?: number[]; clamp?: Skin }
type Box = { bevel?: number; cut?: number; which?: Corners; weight?: Weight }

/** Builds a room out of plates, beams and lights: one Sketch per material, all moved together. */
export class Kit {
  s = Object.fromEntries(Object.keys(SKINS).map((n) => [n, new Sketch()])) as Record<Skin, Sketch>
  private lit = new Sketch()
  slots: Slot[] = []
  lamps: Lamp[] = []
  /** Lights, lamps and screens belong to this place to click, and light up with it. */
  private spot: SpotId | null = null

  belongs(spot: SpotId, fn: () => void) { const before = this.spot; this.spot = spot; fn(); this.spot = before }

  at(pos: P, fn: () => void, rot: P = [0, 0, 0], scale = 1) {
    [...Object.values(this.s), this.lit].reduceRight<() => void>((inner, s) => () => void s.at(pos, inner, rot, scale), fn)()
  }
  /** Moves to a place with axes of its own: x across, y up the surface, z out of it. */
  basis(o: THREE.Vector3, x: THREE.Vector3, y: THREE.Vector3, z: THREE.Vector3, fn: () => void) {
    const e = new THREE.Euler().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z), 'YXZ')
    this.at(o.toArray(), fn, [e.x, e.y, e.z])
  }
  private get here() { return this.lit.place }

  /** A beam with cut edges between two points; `inner` is the side it shows, `w` half its width. */
  beam(m: Skin, a: THREE.Vector3, b: THREE.Vector3, inner: THREE.Vector3, w: number, d: number, o: Beam = {}) {
    const x = b.clone().sub(a), long = x.length()
    x.normalize()
    const z = inner.clone().addScaledVector(x, -inner.dot(x)).normalize()
    this.basis(a, x, z.clone().cross(x), z, () => {
      const section = [[-w, -d * 0.5], [-w, d * 0.4], [-w * 0.5, d], [w * 0.5, d], [w, d * 0.4], [w, -d * 0.5]]
      const ring = (q: number, up = 0) => section.map(([p, r]) => V(q, p, r + up))
      this.s[m].loft([ring(0), ring(long)], { weight: o.weight ?? 'edge', crease: 18 })
      const n = Math.max(1, Math.round(long / (o.step ?? 0.45)))
      for (let i = 1; i < n; i++) this.s[m].line(ring((long * i) / n, 0.004).slice(1, 5), i % 3 ? 'detail' : 'edge')
      if (o.slots) for (let i = 0; i < n; i += 2) this.s[m].line(rect((long * (i + 0.25)) / n, -w * 0.22, (long * 0.5) / n, w * 0.44, d + 0.005), 'hair', true)
      if (o.lights) for (let i = 1; i < n; i += 2) this.quad('strip', ...rect((long * (i + 0.16)) / n, -w * 0.16, (long * 0.68) / n, w * 0.32, d + 0.006))
      for (const t of o.clamps ?? []) this.at([long * t, 0, 0], () => {
        this.box(o.clamp ?? 'white', 0, 0, d + 0.03, 0.16, w * 2 + 0.07, d + 0.03, { cut: 0.035, weight: 'edge' })
        this.box('panel', 0, 0, d + 0.05, 0.08, w * 0.8, 0.02)
      })
    })
  }
  /** A plate with bevelled edges; its outline lies in xy, its back at z. */
  plate(m: Skin, o: Pt[], d: number, bevel = 0.03, weight: Weight = 'detail', z = 0) {
    const ring = (off: number, zz: number) => grow(o, off).map(([x, y]) => V(x, y, zz))
    this.s[m].loft([ring(0, z), ring(0, z + d - bevel), ring(-bevel, z + d)], { weight, crease: 20 })
  }
  /** A frame that runs around an outline. `section`: how far outwards, how far forwards. */
  frame(m: Skin, o: Pt[], section: Pt[], weight: Weight = 'edge') {
    this.s[m].loft(o.map((_, i) => section.map(([off, z]) => V(...grow(o, off)[i], z))), { loop: true, weight, crease: 20 })
  }
  /** A flat band that glows along an outline. */
  band(name: Light, o: Pt[], a: number, b: number, z: number) {
    const A = grow(o, a), B = grow(o, b)
    o.forEach((_, i) => { const j = (i + 1) % o.length; this.quad(name, V(...A[i], z), V(...A[j], z), V(...B[j], z), V(...B[i], z)) })
  }
  quad(name: Light, a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3) { this.glow(name, new THREE.BufferGeometry().setFromPoints([a, b, c, a, c, d])) }
  /** A surface that shines. */
  glow(name: Light, g: THREE.BufferGeometry) { this.lit.pane(this.spot ? `${name} ${this.spot}` : name, g) }
  pane(name: Light, o: Pt[]) { this.glow(name, new THREE.ShapeGeometry(shapeOf(o))) }
  /** A flat wall, with holes. */
  wall(m: Skin, o: Pt[], holes: Pt[][] = [], weight: Weight = 'detail') {
    const s = shapeOf(o)
    for (const h of holes) s.holes.push(new THREE.Path(h.map((p) => new THREE.Vector2(...p))))
    this.s[m].solid(new THREE.ShapeGeometry(s), { open: true, weight })
  }
  /** x, y and z are the middle of the box. */
  box(m: Skin, x: number, y: number, z: number, w: number, h: number, d: number, o: Box = {}) {
    this.at([x, y, z - d / 2], () => this.plate(m, cut(w, h, o.cut ?? 0.001, o.cut ? (o.which ?? 'all') : 'none', -h / 2), d, o.bevel ?? 0.03, o.weight))
  }
  /** Lines on a surface: seams and markings. */
  line(pts: (THREE.Vector3 | P)[], weight: Weight = 'detail', closed = false, m: Skin = 'hull') { this.s[m].line(pts, weight, closed) }
  /** A thin glowing line through points. */
  trace(name: Light, pts: Pt[], w = 0.008, z = 0.004, closed = false) {
    for (let i = 0; i < pts.length - (closed ? 0 : 1); i++) {
      const a = V(...pts[i], z), b = V(...pts[(i + 1) % pts.length], z), d = b.clone().sub(a).normalize(), n = V(-d.y, d.x).multiplyScalar(w / 2)
      a.addScaledVector(d, -w / 2)
      b.addScaledVector(d, w / 2)
      this.quad(name, a.clone().add(n), b.clone().add(n), b.clone().sub(n), a.clone().sub(n))
    }
  }
  /** Leaves room for a screen in any outline that is `w` by `h` large. */
  screen(sheet: string, outline: Pt[], w: number, h: number, px: number, seed = 1) { this.slots.push({ sheet, seed, px, w, h, outline, m: this.here, spot: this.spot }) }
  lamp(kind: Lamp['kind'], pos: P, color: string, power: number, reach: number, o: { to?: P; angle?: number } = {}) {
    this.lamps.push({ kind, at: V(...pos).applyMatrix4(this.here), color, power, reach, angle: o.angle, to: o.to && V(...o.to).applyMatrix4(this.here), spot: this.spot })
  }

  build() { return { skins: Object.fromEntries(Object.entries(this.s).map(([n, s]) => [n, s.build()])) as Record<Skin, ReturnType<Sketch['build']>>, glows: this.lit.build().panes, slots: this.slots, lamps: this.lamps } }
}
export const shapeOf = (o: Pt[]) => new THREE.Shape(o.map((p) => new THREE.Vector2(...p)))
