import * as THREE from 'three'
import { Sketch } from '../lines/Sketch'

type P = [number, number, number]
const V = (x: number, y: number, z = 0) => new THREE.Vector3(x, y, z)
const rad = THREE.MathUtils.degToRad
const range = (a: number, b: number, n: number) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n)

/**
 * The observatory, cut open towards the camera like a section drawing. The
 * floor is y = 0, the big window faces -z, angles run from there to the right.
 */
const R = 5
const SILL = 0.95 // height where the glass begins
const RISE = 4.7
const TOP = 1.2 // how far the glass climbs, radians
const GLASS = rad(74) // half width of the window
const CUT = rad(112) // where the shell is sliced

/** A point on the shell; `e` climbs the curve, `inset` moves it into the room. */
function shell(phi: number, e: number, inset = 0) {
  // below the glass the wall is straight
  if (e < 0) return round(phi, R - inset, Math.max(0, SILL + (e / 0.2) * SILL))
  const r = (R - inset) * Math.cos(e)
  return V(Math.sin(phi) * r, SILL + (RISE - inset) * Math.sin(e), -Math.cos(phi) * r)
}
const round = (phi: number, r: number, y: number) => V(Math.sin(phi) * r, y, -Math.cos(phi) * r)

function envelope(s: Sketch) {
  // glass, and the solid flanks either side of it
  s.sheet((u, v) => shell(-GLASS + 2 * GLASS * u, TOP * v, -0.05), 48, 20, 'glass')
  for (const side of [-1, 1]) {
    s.sheet((u, v) => shell(side * (GLASS + (CUT - GLASS) * u), TOP * v), 10, 20, { weight: 'edge' })
    // panels, each with its own small seams
    for (const e of [0.22, 0.46, 0.72, 0.98]) s.line(range(GLASS, CUT, 10).map((p) => shell(side * p, e, 0.01)), 'detail')
    for (let i = 1; i < 4; i++) {
      const p = side * (GLASS + ((CUT - GLASS) * i) / 4)
      s.line(range(0, TOP, 20).map((e) => shell(p, e, 0.01)), 'hair')
    }
    for (const [e0, e1, k0, k1] of [[0.27, 0.41, 0.3, 0.45], [0.27, 0.41, 0.55, 0.7], [0.51, 0.67, 0.3, 0.7]] as const) {
      const at = (k: number, e: number) => shell(side * (GLASS + (CUT - GLASS) * k), e, 0.012)
      s.line([at(k0, e0), at(k1, e0), at(k1, e1), at(k0, e1)], 'hair', true)
    }
    // the slice itself: a thick wall with its inner structure showing
    const p = side * CUT
    const slab = (a: number, b: number) => range(-0.2, TOP, 24).map((e) => [shell(p, e, -b), shell(p, e, -a)])
    s.loft(slab(0, 0.34).map(([a, b]) => {
      const back = 0.03 * side
      const t = V(Math.cos(p), 0, Math.sin(p)).multiplyScalar(back)
      return [a, b, b.clone().sub(t), a.clone().sub(t)]
    }), { weight: 'section', crease: 30 })
    range(-0.2, TOP, 24).forEach((e, i, all) => {
      if (i === all.length - 1) return
      const n = all[i + 1]
      s.line(i % 2 ? [shell(p, e, 0), shell(p, n, -0.34)] : [shell(p, e, -0.34), shell(p, n, 0)], 'hair')
    })
  }

  // the wall below the glass
  s.sheet((u, v) => round(-CUT + 2 * CUT * u, R, SILL * v), 72, 1, { weight: 'edge' })
  for (let i = 0; i <= 28; i++) {
    const p = -CUT + (2 * CUT * i) / 28
    s.line([round(p, R - 0.01, 0.16), round(p, R - 0.01, SILL - 0.16)], 'hair')
  }
  s.line(range(-CUT, CUT, 72).map((p) => round(p, R - 0.01, 0.16)), 'detail')
  // window sill, deep enough to put things on
  s.loft(range(-CUT, CUT, 72).map((p) => [round(p, R, SILL - 0.12), round(p, R - 0.42, SILL - 0.12), round(p, R - 0.42, SILL), round(p, R, SILL)]), { weight: 'contour', crease: 40 })

  // ribs of the window: heavy ones, with fine glazing bars between
  const rib = (phi: number, half: number, deep: number, weight: 'contour' | 'edge' | 'detail') =>
    s.loft(range(0, TOP, 24).map((e) => {
      const t = V(Math.cos(phi), 0, Math.sin(phi)).multiplyScalar(half)
      const a = shell(phi, e, -0.02), b = shell(phi, e, deep)
      return [a.clone().sub(t), a.clone().add(t), b.clone().add(t), b.clone().sub(t)]
    }), { weight, crease: 40 })
  for (let i = 0; i <= 6; i++) rib(-GLASS + (2 * GLASS * i) / 6, 0.075, 0.3, 'contour')
  for (let i = 0; i < 6; i++) rib(-GLASS + (2 * GLASS * (i + 0.5)) / 6, 0.02, 0.07, 'detail')
  for (const [e, half, deep] of [[0.36, 0.018, 0.12], [0.74, 0.018, 0.12]] as const)
    s.loft(range(-GLASS, GLASS, 60).map((p) => [shell(p, e - half, -0.01), shell(p, e + half, -0.01), shell(p, e + half, deep), shell(p, e - half, deep)]), { weight: 'edge', crease: 40 })
  // the ring that gathers the ribs, open towards us
  const re = R * Math.cos(TOP)
  const ye = SILL + RISE * Math.sin(TOP)
  s.at([0, ye, 0], () => {
    s.lathe([[re - 0.34, -0.26], [re + 0.16, -0.26], [re + 0.44, -0.12], [re + 0.44, 0.3], [re + 0.2, 0.46], [re - 0.34, 0.46], [re - 0.34, -0.26]], { weight: 'contour', crease: 30, open: true })
    s.around(24, () => s.line([[0, -0.262, re - 0.3], [0, -0.262, re + 0.13]], 'hair'))
    s.ring(re - 0.16, -0.264, 'detail')
    s.around(32, () => s.line([[0, -0.1, re + 0.445], [0, 0.28, re + 0.445]], 'hair'))
    s.at([0, 0.4, 0], () => s.drum(re - 0.34, re - 0.34, 0.03, { silent: true }))
  })
}

function floor(s: Sketch) {
  // slab with its cut face and what runs beneath it
  s.lathe([[0, 0], [R + 0.34, 0], [R + 0.34, -0.2], [0, -0.2]].reverse() as [number, number][], { weight: 'section', crease: 30, sides: 96 })
  s.ring(R + 0.34, 0.001, 'section', 0, Math.PI * 2, 96)
  s.around(40, () => s.line([[0, -0.02, R + 0.345], [0, -0.18, R + 0.345]], 'hair'))
  s.at([0, -0.2, 0], () => {
    s.lathe([[R - 0.2, -0.62], [R + 0.1, -0.5], [R + 0.1, 0]], { weight: 'edge', open: true, sides: 96, crease: 25 })
    s.around(30, (i) => { if (i % 3 === 0) s.at([0, -0.27, R + 0.13], () => s.box(0.5, 0.26, 0.1, { weight: 'detail' })); else s.line([[0, 0, R + 0.105], [0, -0.5, R + 0.105]], 'detail') })
    s.at([0, -0.62, 0], () => s.lathe([[R - 1.2, -0.5], [R - 0.7, -0.3], [R - 0.2, 0]], { weight: 'edge', open: true, sides: 96, crease: 25 }))
  })

  // paving: rings and staggered joints
  const rings = [2.55, 3.15, 3.8, 4.45]
  rings.forEach((r) => s.ring(r, 0.004, 'detail', 0, Math.PI * 2, 96))
  rings.slice(0, -1).forEach((r, k) => {
    const n = 28 + k * 6
    for (let i = 0; i < n; i++) {
      const a = ((i + (k % 2) / 2) / n) * Math.PI * 2
      s.line([round(a, r, 0.004), round(a, rings[k + 1], 0.004)], 'hair')
    }
  })
  // round stage with a rail the telescope turns on
  s.lathe([[2.5, 0], [2.5, 0.12], [2.2, 0.12], [2.2, 0.26], [0, 0.26]], { weight: 'edge', sides: 80, crease: 30 })
  s.ring(1.95, 0.264, 'edge', 0, Math.PI * 2, 80)
  s.ring(1.84, 0.264, 'edge', 0, Math.PI * 2, 80)
  s.around(72, (i) => s.line([[0, 0.264, 1.95], [0, 0.264, i % 6 ? 2.03 : 2.12]], i % 6 ? 'hair' : 'detail'))
  s.around(48, () => s.line([[0, 0.264, 1.84], [0, 0.264, 1.95]], 'hair'))
}

/** Pointing direction of the tube, up and out through the window. */
const PIVOT = V(0.35, 2.55, -0.2)
const AIM = V(-0.62, 0.6, -0.78).normalize()

function telescope(s: Sketch) {
  // turning base, pier and fork
  s.at([PIVOT.x, 0.26, PIVOT.z], () => {
    s.lathe([[1.12, 0], [1.12, 0.1], [1.0, 0.16], [0.86, 0.16], [0.86, 0.34], [0.62, 0.42], [0.5, 0.62], [0.44, 0.95], [0.5, 1.12], [0.74, 1.2], [0.74, 1.32], [0, 1.32]], { weight: 'contour', crease: 24 })
    s.around(20, () => s.at([0, 0.13, 1.06], () => s.drum(0.035, 0.035, 0.07, { sides: 6, weight: 'detail' })))
    s.around(60, () => s.line([[0, 0.17, 0.863], [0, 0.33, 0.863]], 'hair'))
    s.around(8, () => s.loft([-0.025, 0.025].map((x) => [V(x, 0.36, 0.84), V(x, 0.36, 0.5), V(x, 0.98, 0.42), V(x, 0.72, 0.52)]), { weight: 'edge' }), 0.2)
  })
  const yaw = Math.atan2(AIM.x, AIM.z)
  s.at([PIVOT.x, 0, PIVOT.z], () => {
    // fork arms either side of the tube
    for (const x of [-1, 1]) {
      const out = [V(0, 1.55, -0.42), V(0, 1.55, 0.42), V(0, 2.1, 0.36), V(0, 2.62, 0.24), V(0, 2.82, 0), V(0, 2.62, -0.24), V(0, 2.1, -0.36)]
      s.loft([0.56, 0.72].map((d) => out.map((p) => p.clone().setX(d * x))), { weight: 'contour' })
      const face = [V(0, 1.68, -0.28), V(0, 1.68, 0.28), V(0, 2.08, 0.23), V(0, 2.3, 0.14), V(0, 2.3, -0.14), V(0, 2.08, -0.23)]
      s.line(face.map((p) => p.clone().setX(0.725 * x)), 'detail', true)
      // bearing cap and hand wheel
      s.at([0.72 * x, 2.55, 0], () => {
        s.lathe([[0.2, 0], [0.2, 0.06], [0.13, 0.1], [0.06, 0.1], [0.06, 0.24], [0, 0.24]], { weight: 'edge', sides: 32 })
        s.at([0, 0.22, 0], () => {
          s.solid(new THREE.TorusGeometry(0.27, 0.016, 8, 40).rotateX(Math.PI / 2), { weight: 'edge', crease: 80 })
          s.around(5, () => s.line([[0, 0, 0.05], [0, 0, 0.26]], 'edge'))
        })
      }, [0, 0, (-Math.PI / 2) * x])
    }
    s.at([0, 1.55, 0], () => s.box(1.44, 0.14, 0.84, { weight: 'edge' }))
  }, [0, yaw, 0])

  // the tube, built along +y and then aimed
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.acos(AIM.y), yaw, 0, 'YXZ'))
  s.with(new THREE.Matrix4().compose(PIVOT, q, V(1, 1, 1)), () => {
    const L = 2.75 // to the front
    s.lathe([
      [0, -1.5], [0.27, -1.5], [0.32, -1.44], [0.32, -1.18], [0.4, -1.08], [0.47, -1.08], [0.47, -0.95], [0.43, -0.92],
      [0.43, 1.72], [0.49, 1.76], [0.49, 1.9], [0.46, 1.93], [0.55, L - 0.05], [0.57, L], [0.51, L], [0.43, 1.95],
    ], { weight: 'contour', crease: 22, open: true, sides: 64 })
    // bands, seams and bolts
    for (const y of [-0.55, -0.42, 0.42, 0.55, 1.2, 1.28]) s.ring(0.434, y, 'edge')
    for (const y of [-0.48, 0.48]) s.around(18, () => s.at([0, y, 0.43], () => s.box(0.03, 0.05, 0.03, { weight: 'hair' })))
    s.around(6, () => { s.line([[0, -0.9, 0.434], [0, -0.55, 0.434]], 'hair'); s.line([[0, 0.55, 0.434], [0, 1.2, 0.434]], 'hair'); s.line([[0, 1.95, 0.466], [0, L - 0.06, 0.549]], 'hair') })
    s.around(24, () => s.line([[0, -1.44, 0.322], [0, -1.19, 0.322]], 'hair'))
    s.at([0, 2.0, 0], () => { s.drum(0.42, 0.42, 0.02, { weight: 'edge' }); s.ring(0.3, 0.024, 'detail'); s.ring(0.12, 0.024, 'detail') })
    // saddle that meets the fork
    s.at([0, 0, 0], () => { s.box(1.12, 0.3, 0.3, { weight: 'edge' }) })
    // finder on brackets, on top of the tube (-z is up once aimed)
    s.at([0, 0.1, -0.66], () => {
      s.lathe([[0, -0.86], [0.055, -0.86], [0.055, -0.66], [0.09, -0.6], [0.09, 0.62], [0.13, 0.7], [0.13, 0.95], [0.11, 0.95], [0.09, 0.7]], { weight: 'edge', open: true, sides: 28 })
      for (const y of [-0.4, 0.42]) { s.at([0, y, 0], () => { s.drum(0.115, 0.115, 0.07, { weight: 'edge', sides: 28 }); s.at([0, 0.035, 0.16], () => s.box(0.07, 0.07, 0.18, { weight: 'detail' })) }) }
    })
    // counterweight rail underneath
    s.at([0, -0.2, 0.62], () => {
      s.bar([0, -0.7, 0], [0, 0.9, 0], 0.025, { weight: 'detail' })
      for (const y of [-0.45, -0.2]) s.at([0, y, 0], () => s.drum(0.13, 0.13, 0.16, { weight: 'edge', sides: 24 }))
      for (const y of [-0.66, 0.86]) s.line([[0, y, 0], [0, y, -0.2]], 'edge')
    })
    // focuser, bent eyepiece and its knobs
    s.at([0, -1.5, 0], () => {
      s.at([0, -0.34, 0], () => { s.drum(0.13, 0.15, 0.34, { weight: 'edge', sides: 32 }); s.ring(0.143, 0.17, 'detail', 0, Math.PI * 2, 32) })
      s.at([0, -0.44, 0], () => s.box(0.24, 0.22, 0.24, { weight: 'edge' }))
      s.at([0, -0.44, -0.12], () => s.lathe([[0.08, 0], [0.08, 0.16], [0.105, 0.19], [0.105, 0.3], [0.07, 0.34], [0, 0.34]], { weight: 'edge', sides: 24 }), [-Math.PI / 2, 0, 0])
      for (const x of [-1, 1]) s.at([0.14 * x, -0.16, 0], () => s.drum(0.06, 0.06, 0.1, { weight: 'edge', sides: 18 }), [0, 0, (-Math.PI / 2) * x])
    })
  })
}

function furniture(s: Sketch) {
  // --- armillary sphere on a stand, front left
  s.at([-3.55, 0, 0.35], () => {
    s.lathe([[0.42, 0], [0.42, 0.06], [0.3, 0.1], [0.1, 0.18], [0.06, 0.3], [0.05, 0.72], [0.1, 0.78], [0.06, 0.84], [0.06, 0.98]], { weight: 'edge', sides: 36 })
    s.at([0, 1.62, 0], () => {
      const hoop = (r: number, w: number, t: number, weight: 'contour' | 'edge' | 'detail') =>
        s.lathe([[r - t, -w], [r, -w], [r, w], [r - t, w], [r - t, -w]], { weight, open: true, sides: 64, crease: 40 })
      s.at([0, 0, 0], () => hoop(0.68, 0.035, 0.03, 'contour'), [Math.PI / 2, 0, 0])
      hoop(0.72, 0.05, 0.05, 'contour')
      s.at([0, 0, 0], () => {
        hoop(0.6, 0.06, 0.02, 'edge')
        s.around(24, (i) => s.line([[0, i % 2 ? 0 : -0.06, 0.602], [0, 0.06, 0.602]], 'hair'))
        s.at([0, 0, 0], () => hoop(0.6, 0.02, 0.02, 'edge'), [Math.PI / 2, 0.8, 0])
        s.at([0, 0, 0], () => hoop(0.6, 0.02, 0.02, 'edge'), [Math.PI / 2, -0.8, 0])
        s.at([0, 0.4, 0], () => hoop(0.44, 0.015, 0.02, 'detail'))
        s.at([0, -0.4, 0], () => hoop(0.44, 0.015, 0.02, 'detail'))
        s.line([[0, -0.84, 0], [0, 0.84, 0]], 'edge')
        s.ball(0.13, { weight: 'edge' }, 24)
      }, [0.1, 0.3, 0.41])
    })
  })

  // --- chart desk along the left wall
  s.at([-3.35, 0, -2.0], () => {
    const top: P[] = [[-0.95, 0.86, -0.42], [0.95, 0.86, -0.42], [0.95, 0.86, 0.42], [-0.95, 0.86, 0.42]]
    s.at([0, 0.86, 0], () => s.box(1.95, 0.06, 0.86, { weight: 'contour' }))
    for (const x of [-0.62, 0.62]) s.at([x, 0.415, 0], () => {
      s.box(0.56, 0.83, 0.76, { weight: 'edge' })
      for (let k = 0; k < 3; k++) s.at([0, 0.26 - k * 0.265, 0.385], () => { s.box(0.48, 0.22, 0.015, { weight: 'detail' }); s.line([[-0.07, 0, 0.012], [0.07, 0, 0.012]], 'edge') })
    })
    // an unrolled chart hanging over the edge, with circles on it
    const y = 0.894
    s.line([[-0.55, y, -0.3], [0.35, y, -0.3], [0.35, y, 0.32], [-0.55, y, 0.32]], 'detail', true)
    s.at([-0.1, y, 0.01], () => { for (const r of [0.08, 0.16, 0.25]) s.ring(r, 0, 'hair', 0, Math.PI * 2, 36); s.line([[-0.25, 0, 0], [0.25, 0, 0]], 'hair'); s.line([[0, 0, -0.25], [0, 0, 0.25]], 'hair') })
    s.at([0.36, y + 0.03, 0.01], () => s.bar([0, 0, -0.33], [0, 0, 0.33], 0.035, { weight: 'edge' }))
    // books and a lamp
    let bx = -0.86
    for (const [w, h] of [[0.06, 0.3], [0.05, 0.26], [0.08, 0.33], [0.05, 0.28]] as const) { s.at([bx + w / 2, 0.89 + h / 2, -0.26], () => s.box(w, h, 0.22, { weight: 'edge' })); bx += w + 0.004 }
    s.at([0.74, 0.89, -0.18], () => {
      s.drum(0.11, 0.1, 0.03, { weight: 'edge', sides: 24 })
      s.line([[0, 0.03, 0], [0.1, 0.36, 0], [-0.16, 0.6, 0.06]], 'edge')
      s.at([-0.2, 0.52, 0.07], () => s.lathe([[0.13, 0], [0.05, 0.11], [0.03, 0.16], [0, 0.16]], { weight: 'edge', sides: 24, open: true }), [0, 0, 0.35])
    })
    void top
  }, [0, rad(52), 0])
  // stool, pushed back
  s.at([-2.55, 0, -0.95], () => {
    s.at([0, 0.56, 0], () => s.drum(0.2, 0.22, 0.07, { weight: 'edge', sides: 28 }))
    s.bar([0, 0.16, 0], [0, 0.56, 0], 0.03, { weight: 'edge' })
    s.around(4, () => s.line([[0, 0.17, 0.02], [0, 0.03, 0.24], [0, 0, 0.24]], 'edge'))
  })

  // --- steps up to the eyepiece, on the right of the stage
  s.at([2.05, 0.26, 1.35], () => {
    for (let k = 0; k < 4; k++) s.at([0, 0.16 + k * 0.2, 0.36 - k * 0.24], () => s.box(0.72, 0.045, 0.26, { weight: 'edge' }))
    for (const x of [-0.38, 0.38]) {
      s.loft([x - 0.02, x + 0.02].map((q) => [V(q, 0, 0.56), V(q, 0.12, 0.56), V(q, 0.88, -0.36), V(q, 0.88, -0.52), V(q, 0.76, -0.52), V(q, 0, 0.4)]), { weight: 'edge' })
      s.line([[x, 0, -0.5], [x, 0.76, -0.5]], 'edge')
      s.line([[x, 0.12, 0.5], [x, 1.0, 0.5], [x, 1.72, -0.36], [x, 1.72, -0.52], [x, 0.88, -0.52]], 'edge')
      s.line([[x, 0.6, 0.5], [x, 1.32, -0.36], [x, 1.32, -0.52]], 'detail')
      s.line([[x, 0.5, 0.06], [x, 1.36, 0.07]], 'detail')
    }
  }, [0, rad(38), 0])

  // --- instrument cabinet on the right wall
  s.at([3.75, 0, -1.7], () => {
    s.at([0, 0.98, 0], () => s.box(1.5, 1.96, 0.55, { weight: 'contour' }))
    s.at([0, 0, 0.28], () => {
      for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) s.at([-0.54 + i * 0.36, 0.22 + j * 0.25, 0], () => { s.box(0.32, 0.21, 0.02, { weight: 'detail' }); s.at([0, 0, 0.015], () => s.box(0.09, 0.025, 0.02, { weight: 'hair' })) })
      s.line([[-0.74, 0.9, 0.002], [0.74, 0.9, 0.002]], 'edge')
      const dial = (x: number, y: number, r: number, hand: number) => s.at([x, y, 0], () => {
        s.drum(r, r, 0.03, { weight: 'edge', sides: 32 })
        s.ring(r * 0.8, 0.032, 'hair', 0, Math.PI * 2, 32)
        s.around(12, () => s.line([[0, 0.032, r * 0.64], [0, 0.032, r * 0.8]], 'hair'))
        s.line([[0, 0.033, 0], [Math.sin(hand) * r * 0.66, 0.033, Math.cos(hand) * r * 0.66]], 'edge')
      }, [Math.PI / 2, 0, 0])
      dial(-0.48, 1.62, 0.2, 2.4); dial(-0.02, 1.62, 0.2, 3.6); dial(-0.52, 1.18, 0.12, 1); dial(-0.22, 1.18, 0.12, 4)
      s.at([0.47, 1.5, 0], () => { s.box(0.42, 0.6, 0.02, { weight: 'edge' }); for (let k = 0; k < 7; k++) s.line([[-0.16, 0.22 - k * 0.07, 0.012], [-0.16 + [0.3, 0.2, 0.32, 0.14, 0.26, 0.3, 0.1][k], 0.22 - k * 0.07, 0.012]], 'hair') })
      for (let i = 0; i < 6; i++) s.at([-0.02 + i * 0.07 , 1.08, 0], () => s.box(0.025, 0.08, 0.05, { weight: 'detail' }))
    })
    // a globe and rolled charts on top
    s.at([-0.42, 1.96, 0], () => {
      s.drum(0.13, 0.05, 0.08, { weight: 'edge', sides: 24 })
      s.at([0, 0.33, 0], () => { s.ball(0.21, { weight: 'edge' }, 32); for (const y of [-0.1, 0, 0.1]) s.ring(Math.sqrt(0.2125 ** 2 - y * y), y, 'hair', 0, Math.PI * 2, 40); s.at([0, 0, 0], () => s.ring(0.25, 0, 'edge', 0, Math.PI * 2, 40), [Math.PI / 2, 0, 0.4]) }, [0, 0, 0.4])
    })
    for (const [x, y] of [[0.2, 0.05], [0.31, 0.05], [0.255, 0.145]] as const) s.bar([x, 1.96 + y, -0.24], [x + 0.03, 1.96 + y, 0.25], 0.05, { weight: 'edge', sides: 18 })
  }, [0, rad(-62), 0])

  // --- hanging orrery under the ring
  s.at([0, 5.2, -0.1], () => {
    s.line([[0, 0, 0], [0, -0.62, 0]], 'edge')
    s.at([0, -0.72, 0], () => {
      s.ball(0.13, { weight: 'edge' }, 24)
      for (const [r, a, size, tilt] of [[0.42, 0.7, 0.045, 0.03], [0.72, 2.5, 0.075, -0.04], [1.08, 4.4, 0.06, 0.05], [1.5, 5.6, 0.11, -0.02]] as const) s.at([0, 0, 0], () => {
        s.ring(r, 0, 'detail')
        s.line([[0, 0, 0], [Math.sin(a) * r, 0, Math.cos(a) * r]], 'hair')
        s.at([Math.sin(a) * r, 0, Math.cos(a) * r], () => { s.ball(size, { weight: 'edge' }, 20); if (size > 0.1) s.ring(size * 1.75, 0, 'detail', 0, Math.PI * 2, 32) })
      }, [tilt, 0, tilt * 1.4])
    })
  })

  // --- cables from the pier to a floor hatch, and small things on the sill
  s.cable([0.9, 0.5, 0.65], [2.5, 0.02, 2.9], 0.12, 'detail')
  s.cable([0.85, 0.5, 0.7], [2.42, 0.02, 2.94], 0.1, 'hair')
  s.at([2.55, 0.01, 3.0], () => { s.at([0, 0.03, 0], () => s.box(0.6, 0.06, 0.45, { weight: 'edge' })); for (let k = -2; k <= 2; k++) s.line([[k * 0.1, 0.062, -0.16], [k * 0.1, 0.062, 0.16]], 'hair') }, [0, 0.7, 0])
  for (const [a, h, r] of [[-38, 0.26, 0.07], [-35.5, 0.16, 0.055], [30, 0.22, 0.08], [44, 0.3, 0.06]] as const) {
    const p = round(rad(a), R - 0.22, SILL)
    s.at(p.toArray() as P, () => s.lathe([[r, 0], [r * 1.15, h * 0.3], [r * 0.9, h * 0.7], [r * 0.45, h * 0.82], [r * 0.5, h], [0, h]], { weight: 'edge', sides: 24 }))
  }
}

export const FLOOR_RADIUS = R
export function buildObservatory() {
  const s = new Sketch()
  envelope(s)
  floor(s)
  telescope(s)
  furniture(s)
  return s.build()
}
