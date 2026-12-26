import * as THREE from 'three'
import { SKINS, type Skin } from '../retro/skins'

/** Line classes, brightest first. They share one width; the tones are in scene.config.ts. */
export const W = { section: 0, contour: 1, edge: 2, detail: 3, hair: 4 } as const
export type Weight = keyof typeof W

/** How a segment decides whether to show; read by the line shader. */
const ALWAYS = 0
const CREASE_CLOSED = 1 // hidden when both faces look away
const SMOOTH = 2 // only where the surface turns away: the silhouette
const CREASE_OPEN = 3

type P = [number, number, number]
export type Solid = {
  weight?: Weight
  /** creases sharper than this many degrees are drawn */
  crease?: number
  /** the surface can be seen from behind, such as a wall */
  open?: boolean
  /** hide surfaces only, draw nothing */
  silent?: boolean
  /** the first so many triangles come in pairs that form one flat-looking panel */
  paired?: number
}

/**
 * Collects simple shapes and turns them into two things: one dark mesh that
 * hides whatever is behind it, and one batch of line segments. Each segment
 * keeps the normals of the two faces beside it, so curved shapes get a true
 * outline from any angle.
 */
export class Sketch {
  private fill: number[] = []
  private facing: number[] = []
  private start: number[] = []
  private end: number[] = []
  private n1: number[] = []
  private n2: number[] = []
  private style: number[] = []
  private panes = new Map<string, number[]>()
  private paints: number[] = []
  private brush: [number, number, number, number] | null = null
  private stack = [new THREE.Matrix4()]
  private bend: { to: THREE.Matrix4; back: THREE.Matrix4; fn: (v: THREE.Vector3) => void } | null = null

  private get m() {
    return this.stack[this.stack.length - 1]
  }

  /** Where a point ends up, after moving, turning and bending. */
  private put(v: THREE.Vector3) {
    v.applyMatrix4(this.m)
    if (!this.bend) return v
    this.bend.fn(v.applyMatrix4(this.bend.back))
    return v.applyMatrix4(this.bend.to)
  }

  /** Everything `draw` adds is bent: `fn` moves each point, in the coordinates of the place where this is called. */
  bent(fn: (v: THREE.Vector3) => void, draw: () => void) {
    this.bend = { to: this.m.clone(), back: this.m.clone().invert(), fn }
    draw()
    this.bend = null
    return this
  }

  /** Draws `fn` moved, turned (radians) and scaled. */
  at(pos: P, fn: () => void, rot: P = [0, 0, 0], scale: number | P = 1) {
    const s = typeof scale === 'number' ? [scale, scale, scale] : scale
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot, 'YXZ'))
    return this.with(new THREE.Matrix4().compose(new THREE.Vector3(...pos), q, new THREE.Vector3(s[0], s[1], s[2])), fn)
  }

  with(matrix: THREE.Matrix4, fn: () => void) {
    this.stack.push(this.m.clone().multiply(matrix))
    fn()
    this.stack.pop()
    return this
  }

  /** Repeats around the y axis. */
  around(n: number, fn: (i: number) => void, offset = 0, sweep = Math.PI * 2) {
    for (let i = 0; i < n; i++) this.at([0, 0, 0], () => fn(i), [0, offset + (i / n) * sweep, 0])
    return this
  }

  /** Everything `fn` adds is covered with a texture of `skins.ts` in this colour. `flat`: it lies on another surface, such as a carpet. */
  paint(skin: Skin, hex: string, fn: () => void, flat = false) {
    const before = this.brush, c = new THREE.Color().setStyle(hex, THREE.LinearSRGBColorSpace)
    this.brush = [SKINS.indexOf(skin) + (flat ? 0.5 : 0), c.r, c.g, c.b]
    fn()
    this.brush = before
    return this
  }

  solid(geometry: THREE.BufferGeometry, o: Solid = {}) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry
    const pos = g.getAttribute('position')
    const v = new THREE.Vector3()
    const pts: THREE.Vector3[] = []
    for (let i = 0; i < pos.count; i++) pts.push(this.put(v.fromBufferAttribute(pos, i)).clone())
    const mirrored = this.m.determinant() < 0
    const key = (p: THREE.Vector3) => `${Math.round(p.x * 2e4)},${Math.round(p.y * 2e4)},${Math.round(p.z * 2e4)}`
    const edges = new Map<string, { a: THREE.Vector3; b: THREE.Vector3; n: THREE.Vector3[] }>()
    const e1 = new THREE.Vector3()
    const e2 = new THREE.Vector3()
    const cross = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => new THREE.Vector3().crossVectors(e1.subVectors(b, a), e2.subVectors(c, a))
    for (let i = 0; i < pts.length; i += 3) {
      const [a, b, c] = mirrored ? [pts[i], pts[i + 2], pts[i + 1]] : [pts[i], pts[i + 1], pts[i + 2]]
      const n = cross(a, b, c)
      if (n.lengthSq() < 1e-14) continue
      if (i / 3 < (o.paired ?? 0)) {
        // both halves of a bent panel share one normal, so its diagonal is never drawn
        const j = (i / 3) % 2 ? i - 3 : i + 3
        n.add(mirrored ? cross(pts[j], pts[j + 2], pts[j + 1]) : cross(pts[j], pts[j + 1], pts[j + 2]))
      }
      n.normalize()
      this.fill.push(...a.toArray(), ...b.toArray(), ...c.toArray())
      for (let k = 0; k < 3; k++) this.facing.push(n.x, n.y, n.z)
      if (this.brush) for (let k = 0; k < 3; k++) this.paints.push(...this.brush)
      if (o.silent) continue
      for (const [p, q] of [[a, b], [b, c], [c, a]]) {
        const kp = key(p)
        const kq = key(q)
        const k = kp < kq ? `${kp}|${kq}` : `${kq}|${kp}`
        const e = edges.get(k)
        if (e) e.n.push(n)
        else edges.set(k, { a: p, b: q, n: [n] })
      }
    }
    const sharp = Math.cos(THREE.MathUtils.degToRad(o.crease ?? 28))
    const w = W[o.weight ?? 'edge']
    for (const { a, b, n } of edges.values()) {
      if (a.distanceToSquared(b) < 1e-6) continue
      if (n.length === 1) this.push(a, b, n[0], n[0], w, ALWAYS)
      else {
        const d = n[0].dot(n[1])
        if (d > 0.99999) continue
        this.push(a, b, n[0], n[1], w, d < sharp ? (o.open ? CREASE_OPEN : CREASE_CLOSED) : SMOOTH)
      }
    }
    return this
  }

  private push(a: THREE.Vector3, b: THREE.Vector3, n1: THREE.Vector3, n2: THREE.Vector3, w: number, kind: number) {
    this.start.push(a.x, a.y, a.z)
    this.end.push(b.x, b.y, b.z)
    this.n1.push(n1.x, n1.y, n1.z)
    this.n2.push(n2.x, n2.y, n2.z)
    this.style.push(w, kind)
  }

  /** A free line through points: seams, cables, markings. */
  line(points: (P | THREE.Vector3)[], weight: Weight = 'detail', closed = false) {
    const p = points.map((q) => this.put(q instanceof THREE.Vector3 ? q.clone() : new THREE.Vector3(...q)))
    const up = new THREE.Vector3(0, 1, 0)
    for (let i = 0; i + 1 < p.length + (closed ? 1 : 0); i++) this.push(p[i], p[(i + 1) % p.length], up, up, W[weight], ALWAYS)
    return this
  }

  /** A circle around the y axis, or part of one. */
  ring(r: number, y = 0, weight: Weight = 'detail', from = 0, to = Math.PI * 2, n = 72) {
    const full = Math.abs(to - from - Math.PI * 2) < 1e-6
    const count = Math.max(3, Math.round((n * (to - from)) / (Math.PI * 2)))
    const pts: P[] = []
    for (let i = 0; i < count + (full ? 0 : 1); i++) {
      const a = from + ((to - from) * i) / count
      pts.push([Math.sin(a) * r, y, Math.cos(a) * r])
    }
    return this.line(pts, weight, full)
  }

  box(w: number, h: number, d: number, o?: Solid) {
    return this.solid(new THREE.BoxGeometry(w, h, d), o)
  }

  /** Cylinder or cone standing on y = 0. */
  drum(r0: number, r1: number, h: number, o: Solid & { sides?: number; hollow?: boolean } = {}) {
    const g = new THREE.CylinderGeometry(r1, r0, h, o.sides ?? 40, 1, o.hollow ?? false)
    return this.solid(g.translate(0, h / 2, 0), { ...o, open: o.open ?? o.hollow })
  }

  /** Turned shape: [radius, height] pairs from bottom to top. */
  lathe(profile: [number, number][], o: Solid & { sides?: number } = {}) {
    return this.solid(new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(Math.max(r, 1e-5), y)), o.sides ?? 56), o)
  }

  ball(r: number, o: Solid = {}, detail = 40) {
    return this.solid(new THREE.SphereGeometry(r, detail, detail / 2), { ...o, crease: o.crease ?? 60 })
  }

  /** Round bar between two points. */
  bar(a: P, b: P, r: number, o: Solid & { sides?: number } = {}) {
    const from = new THREE.Vector3(...a)
    const dir = new THREE.Vector3(...b).sub(from)
    const h = dir.length()
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize())
    return this.with(new THREE.Matrix4().compose(from, q, new THREE.Vector3(1, 1, 1)), () => this.drum(r, r, h, { sides: 14, ...o, crease: 50 }))
  }

  /** Skins a row of cross-sections, each a closed loop with the same number of points. */
  loft(loops: THREE.Vector3[][], o: Solid & { loop?: boolean } = {}) {
    const out: number[] = []
    const tri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => out.push(...a.toArray(), ...b.toArray(), ...c.toArray())
    const n = loops[0].length
    const last = o.loop ? loops.length : loops.length - 1
    for (let i = 0; i < last; i++) {
      const A = loops[i]
      const B = loops[(i + 1) % loops.length]
      for (let j = 0; j < n; j++) {
        const k = (j + 1) % n
        tri(A[j], B[j], B[k])
        tri(A[j], B[k], A[k])
      }
    }
    const paired = out.length / 9
    if (!o.loop) {
      const cap = (l: THREE.Vector3[], flip: boolean) => {
        for (let j = 1; j + 1 < n; j++) flip ? tri(l[0], l[j + 1], l[j]) : tri(l[0], l[j], l[j + 1])
      }
      cap(loops[0], false)
      cap(loops[loops.length - 1], true)
      // faces must look outwards whichever way the loops were drawn
      let volume = 0
      for (let i = 0; i < out.length; i += 9) {
        const [ax, ay, az, bx, by, bz, cx, cy, cz] = out.slice(i, i + 9)
        volume += ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx)
      }
      if (volume < 0) for (let i = 0; i < out.length; i += 9) for (let k = 3; k < 6; k++) [out[i + k], out[i + k + 3]] = [out[i + k + 3], out[i + k]]
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(out, 3))
    return this.solid(g, { ...o, paired })
  }

  /** An open sheet from a grid of points. Goes to the dark mesh, or to a named cosmos pane. */
  sheet(point: (u: number, v: number) => THREE.Vector3, nu: number, nv: number, target: Solid | string = {}) {
    const g = new THREE.PlaneGeometry(1, 1, nu, nv)
    const p = g.getAttribute('position')
    for (let i = 0; i < p.count; i++) {
      const q = point(p.getX(i) + 0.5, p.getY(i) + 0.5)
      p.setXYZ(i, q.x, q.y, q.z)
    }
    return typeof target === 'string' ? this.pane(target, g) : this.solid(g, { open: true, ...target })
  }

  /** A surface that shows the cosmos instead of a dark face. */
  pane(name: string, geometry: THREE.BufferGeometry) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry
    const pos = g.getAttribute('position')
    const v = new THREE.Vector3()
    const list = this.panes.get(name) ?? []
    for (let i = 0; i < pos.count; i++) list.push(...this.put(v.fromBufferAttribute(pos, i)).toArray())
    this.panes.set(name, list)
    return this
  }

  build() {
    const soup = (list: number[]) => {
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.Float32BufferAttribute(list, 3))
      return g
    }
    const lines = new THREE.InstancedBufferGeometry()
    lines.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3))
    lines.setIndex([0, 1, 2, 0, 2, 3])
    const add = (name: string, list: number[], size: number) => lines.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(list), size))
    add('aStart', this.start, 3)
    add('aEnd', this.end, 3)
    add('aN1', this.n1, 3)
    add('aN2', this.n2, 3)
    add('aStyle', this.style, 2)
    lines.instanceCount = this.style.length / 2
    const fill = soup(this.fill).setAttribute('normal', new THREE.Float32BufferAttribute(this.facing, 3))
    if (this.paints.length) fill.setAttribute('aPaint', new THREE.Float32BufferAttribute(this.paints, 4))
    return {
      fill,
      lines,
      panes: Object.fromEntries([...this.panes].map(([k, l]) => [k, soup(l)])) as Record<string, THREE.BufferGeometry>,
      segments: this.style.length / 2,
    }
  }
}

export type Built = ReturnType<Sketch['build']>
