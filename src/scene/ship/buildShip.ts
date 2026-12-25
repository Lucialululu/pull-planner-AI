import * as THREE from 'three'
import { Sketch } from '../lines/Sketch'

type P = [number, number, number]
const V = (x: number, y: number, z = 0) => new THREE.Vector3(x, y, z)
const rad = THREE.MathUtils.degToRad

/**
 * The ship: a tall crescent keel holding a lantern of stacked decks, one deck
 * for each room. From the top: observatory dome, news, archive, quarters,
 * engines. About 11 units high, centred on the origin.
 */

// the crescent runs from its upper tip, down the left side, to its lower tip
const CX = 1.05
const RX = 3.75
const RY = 5.15
const FROM = rad(52)
const TO = rad(243)
export const TOWER_X = 0.55

function keelAt(t: number) {
  const a = FROM + (TO - FROM) * t
  const p = V(CX + RX * Math.cos(a), RY * Math.sin(a))
  const out = V(Math.cos(a) / RX, Math.sin(a) / RY).normalize()
  const body = Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0, t))), 0.85)
  return { p, out, w: 0.035 + 0.62 * body, d: 0.04 + 0.4 * body }
}

const PROFILE: [number, number][] = [
  [1, 0.16], [0.5, 0.78], [-0.45, 1], [-0.95, 0.6], [-0.95, -0.6], [-0.45, -1], [0.5, -0.78], [1, -0.16],
]
function keelLoop(t: number, sw = 1, sd = 1, shift = 0) {
  const { p, out, w, d } = keelAt(t)
  return PROFILE.map(([r, z]) => p.clone().addScaledVector(out, r * w * sw + shift).setZ(z * d * sd))
}
/** Parameter on the crescent at a height, on its long left side. */
const keelT = (y: number) => (Math.PI - Math.asin(y / RY) - FROM) / (TO - FROM)

function range(a: number, b: number, n: number) {
  return Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n)
}

function keel(s: Sketch) {
  s.loft(range(0, 1, 90).map((t) => keelLoop(t)), { weight: 'edge', crease: 20 })

  // armour plates laid over the beam, with gaps between them
  const plates: [number, number][] = [[0.075, 0.175], [0.19, 0.3], [0.315, 0.395], [0.41, 0.565], [0.58, 0.68], [0.695, 0.81], [0.825, 0.92]]
  for (const [a, b] of plates) {
    s.loft(range(a, b, 14).map((t) => keelLoop(t, 0.86, 1.13, 0.012)), { weight: 'edge', crease: 20 })
    // seams and rivets on the flat sides of each plate
    const n = Math.max(2, Math.round((b - a) * 44))
    for (const side of [1, -1]) {
      for (let i = 1; i < n; i++) {
        const { p, out, w, d } = keelAt(a + ((b - a) * i) / n)
        const z = d * 1.13 * side
        const at = (r: number, k: number) => p.clone().addScaledVector(out, r * w * 0.86 + 0.012).setZ(z * k * 1.003)
        s.line([at(-0.45, 1), at(0.5, 0.78)], i % 3 ? 'hair' : 'detail')
      }
      s.line(range(a, b, 14).map((t) => {
        const { p, out, w, d } = keelAt(t)
        return p.clone().addScaledVector(out, w * 0.02).setZ(d * 1.13 * side * 0.895 * 1.004)
      }), 'hair')
    }
  }

  // round hatches here and there
  for (const side of [1, -1])
    for (const t of [0.13, 0.245, 0.355, 0.63, 0.75, 0.87]) {
      const { p, out, w, d } = keelAt(t)
      const along = V(-out.y, out.x)
      const circle = (r: number, lift: number) => range(0, Math.PI * 2, 28).slice(0, -1).map((a) => {
        const k = Math.sin(a) * r // across the plate, which slopes slightly
        return p.clone().addScaledVector(along, Math.cos(a) * r * w * 1.7).addScaledVector(out, k * w * 1.7).setZ(side * d * 1.13 * (0.895 - k * 0.42) + side * lift)
      })
      // a raised lid, so the seams stop at its edge
      s.loft([circle(0.17, 0), circle(0.165, 0.05)], { weight: 'edge', crease: 50 })
      s.line(circle(0.11, 0.052), 'detail', true)
    }

  // a row of small lit windows along the thick part
  for (const side of [1, -1])
    for (let i = 0; i < 15; i++) {
      const t = 0.425 + i * 0.0092
      const { p, out, w, d } = keelAt(t)
      const next = keelAt(t + 0.0052)
      const z = (k: number, dd: number) => dd * 1.13 * side * k * 1.012
      const quad = [
        p.clone().addScaledVector(out, -0.3 * w).setZ(z(0.964, d)),
        p.clone().addScaledVector(out, -0.08 * w).setZ(z(0.913, d)),
        next.p.clone().addScaledVector(next.out, -0.08 * next.w).setZ(z(0.913, next.d)),
        next.p.clone().addScaledVector(next.out, -0.3 * next.w).setZ(z(0.964, next.d)),
      ]
      quadPane(s, quad)
      s.line(quad, 'detail', true)
    }

  // spine rail and stand-offs on the outer edge
  const rail = range(0.2, 0.86, 60).map((t) => {
    const { p, out, w } = keelAt(t)
    return p.clone().addScaledVector(out, w + 0.13)
  })
  s.line(rail, 'edge')
  for (let i = 0; i <= 60; i += 4) {
    const { p, out, w } = keelAt(0.2 + (0.66 * i) / 60)
    s.line([p.clone().addScaledVector(out, w), rail[i]], 'detail')
  }

  // tips: masts with rings and small lamps
  for (const [t, size] of [[0, 1.3], [1, 0.5]] as const) {
    const { p } = keelAt(t)
    const q = keelAt(t ? 0.99 : 0.01).p
    const dir = p.clone().sub(q).normalize()
    const e = p.clone().addScaledVector(dir, size)
    s.bar(p.toArray() as P, e.toArray() as P, 0.018, { weight: 'edge' })
    for (const k of [0.25, 0.42, 0.56]) {
      const m = p.clone().addScaledVector(dir, size * k)
      s.with(new THREE.Matrix4().compose(m, new THREE.Quaternion().setFromUnitVectors(V(0, 1), dir), V(1, 1, 1)), () => s.drum(0.09 - k * 0.07, 0.09 - k * 0.07, 0.03, { sides: 16, weight: 'detail' }))
    }
    s.at(e.toArray() as P, () => s.ball(0.045, { weight: 'edge' }, 14))
  }
}

function quadPane(s: Sketch, q: THREE.Vector3[], name = 'windows') {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute([0, 1, 2, 0, 2, 3].flatMap((i) => q[i].toArray()), 3))
  s.pane(name, g)
}

/** A curved window on a drum, with its frame. */
function drumWindow(s: Sketch, r: number, y0: number, y1: number, a0: number, a1: number, frame: 'edge' | 'detail' = 'detail') {
  const n = Math.max(1, Math.round((a1 - a0) / 0.11))
  const at = (a: number, y: number, k = 1) => V(Math.sin(a) * r * k, y, Math.cos(a) * r * k)
  s.sheet((u, v) => at(a0 + (a1 - a0) * u, y0 + (y1 - y0) * v, 1.004), n, 1, 'windows')
  const arc = range(a0, a1, n)
  s.line([...arc.map((a) => at(a, y0, 1.006)), ...arc.reverse().map((a) => at(a, y1, 1.006))], frame, true)
}

function tower(s: Sketch) {
  // --- observatory: a glass dome in a collar, telescope slit open to the sky
  s.at([0, 2.0, 0], () => {
    s.lathe([[1.28, 0], [1.44, 0.07], [1.44, 0.21], [1.3, 0.28], [1.3, 0.4], [1.2, 0.46]], { weight: 'edge', crease: 20 })
    s.around(28, () => s.line([[0, 0.075, 1.445], [0, 0.205, 1.445]], 'hair'))
    const R = 1.16
    const H = 1.3
    const dome = (e: number, k = 1): [number, number] => [R * k * Math.cos(e), 0.46 + H * k * Math.sin(e)]
    const g = new THREE.LatheGeometry(range(0, 1.36, 14).map((e) => new THREE.Vector2(...dome(e, 0.985))), 48)
    s.pane('windows', g)
    s.lathe([[R * 0.98, 0.4], ...range(0, 1.36, 14).map((e) => dome(e, 0.975))], { silent: true })
    s.around(12, () => {
      const loops = range(0, 1.36, 14).map((e) => {
        const [r0, y0] = dome(e, 0.98)
        const [r1, y1] = dome(e, 1.035)
        const t = 0.028
        return [V(-t, y0, r0), V(t, y0, r0), V(t, y1, r1), V(-t, y1, r1)]
      })
      s.loft(loops, { weight: 'edge', crease: 35 })
    })
    for (const e of [0.42, 0.86]) s.ring(dome(e, 1.0)[0], dome(e, 1.0)[1], 'detail')
    s.at([0, 0.46 + H * Math.sin(1.36), 0], () => {
      s.lathe([[0.26, -0.02], [0.3, 0.04], [0.3, 0.12], [0.18, 0.18], [0.12, 0.34], [0.05, 0.4], [0.03, 0.92], [0, 0.94]], { weight: 'edge', sides: 28 })
      s.ring(0.17, 0.66, 'detail', 0, Math.PI * 2, 28)
      s.ring(0.12, 0.82, 'detail', 0, Math.PI * 2, 28)
      s.around(3, () => s.line([[0, 0.66, 0.17], [0, 0.4, 0.05]], 'hair'))
    })
  })

  // the telescope, looking out through the dome
  s.at([0.3, 2.95, 0.3], () => {
    s.lathe([[0, 0], [0.15, 0], [0.15, 1.12], [0.19, 1.16], [0.19, 1.62], [0.165, 1.62], [0.14, 1.2]], { weight: 'contour', open: true, sides: 32, crease: 25 })
    s.at([0, 0.42, 0], () => s.lathe([[0.3, 0], [0.3, 0.1], [0.22, 0.2], [0.15, 0.2]], { weight: 'edge', sides: 32, crease: 25, open: true }))
    for (const y of [0.86, 0.93, 1.3]) s.ring(y > 1.2 ? 0.193 : 0.153, y, 'detail', 0, Math.PI * 2, 32)
  }, [0.62, 0.35, -0.72])

  // --- news deck: the wide one
  s.at([0, 0.92, 0], () => {
    s.lathe([[0, 0], [1.36, 0], [1.72, 0.14], [1.98, 0.3], [2.04, 0.4], [2.04, 0.76], [1.96, 0.86], [1.66, 1.0], [1.38, 1.08], [0, 1.08]], { weight: 'contour', crease: 14, sides: 72 })
    s.around(24, (i) => i % 6 !== 5 && drumWindow(s, 2.04, 0.46, 0.7, -0.105, 0.105))
    s.around(24, () => s.line([[0, 0.15, 1.725], [0, 0.3, 1.985]], 'hair'))
    s.around(12, () => {
      s.line([[0, 0.865, 1.955], [0, 1.0, 1.665]], 'detail')
      // brackets carrying the overhang
      s.loft([-0.035, 0.035].map((x) => [V(x, 0.3, 1.99), V(x, 0.12, 1.7), V(x, -0.02, 1.36), V(x, -0.34, 1.3), V(x, -0.2, 1.5), V(x, 0.14, 1.93)]), { weight: 'edge' })
    }, 0.13)
    // skylights and vents on the roof
    s.around(6, (i) => s.at([0, 0.98, 1.6], () => i % 2 ? s.box(0.34, 0.16, 0.22, { weight: 'edge' }) : s.drum(0.14, 0.1, 0.17, { sides: 20, weight: 'edge' })), 0.5)
    // railing on the roof edge
    s.ring(1.86, 1.05, 'detail')
    s.ring(1.86, 0.98, 'hair')
    s.around(36, () => s.line([[0, 0.9, 1.86], [0, 1.05, 1.86]], 'hair'))
    // docking port facing forward
    s.at([1.96, 0.56, 0], () => {
      s.drum(0.3, 0.3, 0.22, { sides: 8, weight: 'edge' })
      s.at([0, 0.22, 0], () => { s.drum(0.22, 0.2, 0.1, { sides: 28, weight: 'edge' }); s.ring(0.13, 0.102, 'detail', 0, Math.PI * 2, 28) })
    }, [0, 0, -Math.PI / 2])
  }, [0, 0, 0], [0.88, 1, 0.88])

  // --- archive: tall and narrow, set back towards the keel
  s.at([-0.16, -1.42, 0], () => {
    s.lathe([[0, 0], [1.1, 0], [1.26, 0.1], [1.26, 0.24], [1.14, 0.32], [1.14, 1.98], [1.24, 2.06], [1.24, 2.2], [1.12, 2.34], [0, 2.34]], { weight: 'contour', crease: 20 })
    s.around(20, (i) => {
      s.line([[0, 0.34, 1.142], [0, 1.96, 1.142]], 'detail')
      s.at([0, 0, 0], () => {
        if (i % 5 !== 4) {
          drumWindow(s, 1.14, 0.52, 1.06, -0.075, 0.075)
          drumWindow(s, 1.14, 1.2, 1.76, -0.075, 0.075)
        } else for (let k = 0; k < 9; k++) s.line([[-0.09, 0.56 + k * 0.14, 1.142], [0.09, 0.56 + k * 0.14, 1.142]], 'detail')
      }, [0, Math.PI / 20, 0])
      s.line([[0, 0.1, 1.262], [0, 0.24, 1.262]], 'hair')
    })
    s.ring(1.143, 1.13, 'detail')
    // buttresses, and a stair winding up between the collars
    s.around(5, () => s.loft([-0.045, 0.045].map((x) => [V(x, 0.24, 1.12), V(x, 0.24, 1.4), V(x, 0.42, 1.36), V(x, 1.86, 1.24), V(x, 2.06, 1.34), V(x, 2.06, 1.12)]), { weight: 'edge' }), 0.157 + (Math.PI * 2 * 4) / 20)
    const step = (i: number, r: number, lift = 0): P => { const a = 0.9 + i * 0.075; return [Math.sin(a) * r, 0.34 + (i / 70) * 1.66 + lift, Math.cos(a) * r] }
    for (let i = 0; i < 70; i++) s.line([step(i, 1.15), step(i, 1.36)], 'detail')
    s.line(range(0, 70, 70).map((i) => step(i, 1.36)), 'edge')
    s.line(range(0, 70, 70).map((i) => step(i, 1.36, 0.13)), 'detail')
    for (let i = 0; i <= 70; i += 5) s.line([step(i, 1.36), step(i, 1.36, 0.13)], 'hair')
    // equipment boxes and pipes climbing the outside
    for (const [a, y, h] of [[0.62, 0.4, 0.62], [2.4, 0.9, 0.8], [3.9, 0.45, 0.5]] as const)
      s.at([0, 0, 0], () => {
        s.at([0, y + h / 2, 1.24], () => {
          s.box(0.36, h, 0.24, { weight: 'edge' })
          s.at([0, 0.02, 0.125], () => { s.box(0.24, h * 0.62, 0.03, { weight: 'detail' }); for (let k = -2; k <= 2; k++) s.line([[-0.09, k * h * 0.1, 0.018], [0.09, k * h * 0.1, 0.018]], 'hair') })
        })
        for (const dx of [-0.1, 0, 0.1]) s.bar([dx, y + h, 1.21], [dx, 2.06, 1.21], 0.018, { weight: 'detail', sides: 8 })
      }, [0, a, 0])
  }, [0, 0, 0], [0.84, 1, 0.84])

  // --- my quarters: small, a little forward, round windows and a balcony
  s.at([0.22, -2.52, 0], () => {
    s.lathe([[0, 0], [0.7, 0], [0.98, 0.16], [1.06, 0.3], [1.06, 0.86], [0.98, 0.98], [0.8, 1.06], [0, 1.06]], { weight: 'contour', crease: 18 })
    s.around(12, () => {
      s.at([0, 0.58, 1.062], () => {
        const c = range(0, Math.PI * 2, 24).slice(0, -1)
        s.pane('windows', new THREE.CircleGeometry(0.135, 24).translate(0, 0, 0.012))
        s.line(c.map((a) => [Math.cos(a) * 0.135, Math.sin(a) * 0.135, 0.016] as P), 'edge', true)
        s.line(c.map((a) => [Math.cos(a) * 0.185, Math.sin(a) * 0.185, 0.002] as P), 'hair', true)
      })
    })
    s.around(12, () => s.line([[0, 0.31, 1.063], [0, 0.85, 1.063]], 'hair'), Math.PI / 12)
    s.around(12, () => s.loft([-0.025, 0.025].map((x) => [V(x, 0.26, 1.3), V(x, 0.26, 1.0), V(x, 0.02, 0.74), V(x, 0.02, 0.8)]), { weight: 'detail' }), 0.26)
    s.at([0, 0.26, 0], () => {
      s.drum(1.34, 1.34, 0.05, { weight: 'edge', sides: 48 })
      s.ring(1.32, 0.26, 'detail')
      s.ring(1.32, 0.16, 'hair')
      s.around(30, () => s.line([[0, 0.05, 1.32], [0, 0.26, 1.32]], 'hair'))
    })
  })

  // --- engines
  s.at([0.1, -3.42, 0], () => {
    s.lathe([[0, 0], [0.62, 0], [0.86, 0.14], [0.86, 0.5], [0.72, 0.62], [0.72, 0.8], [0.84, 0.88], [0, 0.88]], { weight: 'contour', crease: 20, sides: 48 })
    s.around(16, () => { s.line([[0, 0.15, 0.863], [0, 0.5, 0.863]], 'hair'); s.at([0, 0.7, 0.75], () => s.box(0.08, 0.12, 0.1, { weight: 'detail' })) })
    // main bell, open below
    const bell: [number, number][] = [[0.2, 0.05], [0.26, -0.1], [0.4, -0.3], [0.54, -0.55], [0.62, -0.82], [0.66, -0.98], [0.62, -0.98], [0.5, -0.56], [0.36, -0.3], [0.2, -0.1]]
    s.lathe(bell, { weight: 'edge', open: true, crease: 50, sides: 44 })
    for (const [r, y] of [[0.402, -0.3], [0.542, -0.55], [0.624, -0.82]] as const) s.ring(r, y, 'detail', 0, Math.PI * 2, 44)
    s.around(16, () => s.line([[0, -0.3, 0.403], [0, -0.55, 0.543], [0, -0.82, 0.624]], 'hair'))
    s.pane('engines', new THREE.CircleGeometry(0.47, 32).rotateX(Math.PI / 2).translate(0, -0.52, 0))
    // four small ones on arms
    s.around(4, () => {
      s.at([0, 0.18, 1.12], () => {
        s.bar([0, 0.12, -0.3], [0, 0.12, 0], 0.07, { weight: 'edge' })
        s.lathe([[0, 0.34], [0.11, 0.3], [0.15, 0.2], [0.15, 0.02], [0.1, -0.04], [0.13, -0.16], [0.21, -0.36], [0.185, -0.36], [0.1, -0.16]], { weight: 'edge', open: true, sides: 24, crease: 35 })
        s.pane('engines', new THREE.CircleGeometry(0.15, 20).rotateX(Math.PI / 2).translate(0, -0.26, 0))
      })
    }, Math.PI / 4)
  })

  // the neck pieces between decks, so the stack reads as one body
  s.at([0.05, -1.5, 0], () => { s.drum(0.68, 0.68, 0.12, { weight: 'edge' }); s.around(22, () => s.line([[0, 0, 0.682], [0, 0.12, 0.682]], 'hair')) })
}

/** A lattice arm from the keel to a deck. */
function truss(s: Sketch, a: P, b: P, size: number, n: number) {
  const A = V(...a), B = V(...b)
  const dir = B.clone().sub(A).normalize()
  const up = V(-dir.y, dir.x).multiplyScalar(size)
  const z = V(0, 0, size)
  const corner = (t: number, i: number) => A.clone().lerp(B, t).addScaledVector(up, i < 2 ? 1 : -1).addScaledVector(z, i % 2 ? 1 : -1)
  for (let i = 0; i < 4; i++) s.bar(corner(0, i).toArray() as P, corner(1, i).toArray() as P, 0.024, { weight: 'edge', sides: 8 })
  for (let k = 0; k < n; k++) {
    const t0 = k / n, t1 = (k + 1) / n
    for (const [i, j] of [[0, 2], [1, 3], [0, 1], [2, 3]]) s.line(k % 2 ? [corner(t0, i), corner(t1, j)] : [corner(t0, j), corner(t1, i)], 'detail')
    s.line([corner(t1, 0), corner(t1, 1), corner(t1, 3), corner(t1, 2)], 'hair', true)
  }
}

function rigging(s: Sketch) {
  const inner = (y: number): P => {
    const { p, out, w } = keelAt(keelT(y))
    return p.addScaledVector(out, -w * 0.9).toArray() as P
  }
  truss(s, inner(1.5), [TOWER_X - 1.7, 1.5, 0], 0.17, 4)
  truss(s, inner(-0.45), [TOWER_X - 1.08, -0.45, 0], 0.15, 7)
  truss(s, inner(-2.3), [TOWER_X - 0.8, -2.3, 0], 0.15, 6)

  // stays, like the strings of a harp, from the upper curve to the wide deck
  for (let i = 0; i < 9; i++) {
    const { p, out, w } = keelAt(0.045 + i * 0.03)
    const q = p.clone().addScaledVector(out, -w * 0.95)
    s.line([q, [TOWER_X - 0.25 - i * 0.165, 1.93 - i * 0.006, 0]], i % 2 ? 'hair' : 'detail')
  }
  // and from the lower curve up to the engines
  for (let i = 0; i < 5; i++) {
    const { p, out, w } = keelAt(0.95 - i * 0.04)
    s.line([p.clone().addScaledVector(out, -w * 0.95), [TOWER_X - 0.72, -2.95 + i * 0.05, 0]], i % 2 ? 'hair' : 'detail')
  }

  // long radiators folded back along the outer side, like a wing
  for (const [y, len, turn] of [[2.55, 1.35, 0.34], [1.75, 2.05, 0.46], [0.85, 2.6, 0.6], [-0.15, 2.75, 0.76], [-1.15, 2.3, 0.94], [-2.05, 1.5, 1.12]] as const) {
    const { p, out, w } = keelAt(keelT(y))
    s.at(p.addScaledVector(out, w * 0.8).toArray() as P, () => {
      s.box(0.26, 0.26, 0.26, { weight: 'edge' })
      s.at([-len / 2 - 0.12, 0, 0], () => {
        const h = 0.34
        const outline = [V(len / 2, -h * 0.35), V(len / 2, h * 0.35), V(len / 2 - 0.3, h / 2), V(-len / 2 + 0.25, h / 2), V(-len / 2, h * 0.1), V(-len / 2 + 0.05, -h / 2), V(len / 2 - 0.3, -h / 2)]
        s.loft([-0.03, 0.03].map((z) => outline.map((q) => q.clone().setZ(z))), { weight: 'edge' })
        for (const z of [-0.033, 0.033]) {
          for (let i = 1; i < 11; i++) { const x = len / 2 - 0.3 - ((len - 0.55) * i) / 11; s.line([[x, -h / 2, z], [x, h / 2, z]], 'hair') }
          s.line([[len / 2, 0, z], [-len / 2 + 0.02, 0, z]], 'detail')
        }
      })
    }, [0, 0, turn])
  }

  // dish on an arm, and a few whips
  s.at([TOWER_X + 0.8, -0.75, 0.55], () => {
    s.bar([-0.2, 0, -0.1], [0.55, 0.12, 0.25], 0.03, { weight: 'edge' })
    s.at([0.62, 0.16, 0.28], () => {
      s.lathe([[0.02, 0], [0.24, 0.05], [0.42, 0.17], [0.5, 0.28], [0.485, 0.285], [0.4, 0.185], [0.22, 0.07], [0, 0.03]], { weight: 'edge', open: true, sides: 36, crease: 50 })
      s.around(10, () => s.line([[0, 0.05, 0.245], [0, 0.17, 0.425], [0, 0.28, 0.503]], 'hair'))
      s.around(3, () => s.line([[0, 0.19, 0.4], [0, 0.55, 0]], 'detail'))
      s.at([0, 0.55, 0], () => s.ball(0.04, { weight: 'detail' }, 12))
    }, [0.5, 0.9, -0.95])
  })
  for (const [x, y, z, h] of [[1.2, 1.96, 0.9, 0.9], [1.42, 1.94, 0.7, 0.55], [0.5, 1.98, -1.4, 0.75]] as const) {
    s.line([[TOWER_X + x, y, z], [TOWER_X + x, y + h, z]], 'edge')
    s.line([[TOWER_X + x - 0.06, y + h * 0.7, z], [TOWER_X + x + 0.06, y + h * 0.7, z]], 'detail')
  }

  // a small boat hanging from the lower tip
  const tip = keelAt(0.955).p
  s.line([tip, V(tip.x, tip.y - 0.55)], 'detail')
  s.at([tip.x, tip.y - 0.72, 0], () => {
    s.lathe([[0, -0.42], [0.1, -0.38], [0.17, -0.2], [0.17, 0.1], [0.1, 0.24], [0, 0.27]], { weight: 'edge', sides: 24, crease: 20 })
    s.at([0, 0.09, 0], () => s.ring(0.172, 0, 'detail', 0, Math.PI * 2, 24))
    s.ring(0.172, -0.16, 'detail', 0, Math.PI * 2, 24)
    drumWindow(s, 0.17, -0.09, 0.04, -0.5, 0.5)
    s.box(0.5, 0.03, 0.12, { weight: 'detail' })
  }, [0, 0.4, Math.PI / 2 - 0.12])
}

export const ENGINE: P = [TOWER_X + 0.1, -3.95, 0]

export function buildShip() {
  const s = new Sketch()
  keel(s)
  s.at([TOWER_X, 0, 0], () => tower(s))
  rigging(s)
  return s.build()
}
