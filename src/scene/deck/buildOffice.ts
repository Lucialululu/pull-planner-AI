import * as THREE from 'three'
import { Sketch } from '../lines/Sketch'
import { joints, outline, outlineAt, panel, plate, strip, wall, type Slot } from './parts'

const X0 = -8, X1 = 5.2, Z = -9.4, H = 4.22, IN = -0.52, MID = -1.4
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)

/** The wall of screens, as columns from left to right: how wide, and the heights from top to bottom. */
const GAP = 0.12, LOW = 1.48, HIGH = 3.86
const COLUMNS: [number, number[]][] = [[1.12, [1]], [1.9, [0.56, 0.44]], [2.6, [1]], [1.34, [0.44, 0.56]], [1.12, [1]]]
const mosaic = (): Slot[] => {
  const out: Slot[] = []
  let x = MID - (COLUMNS.reduce((n, [w]) => n + w, 0) + GAP * (COLUMNS.length - 1)) / 2
  for (const [w, parts] of COLUMNS) {
    let y = HIGH
    for (const k of parts) {
      const h = (HIGH - LOW - GAP * (parts.length - 1)) * k
      out.push({ x: x + w / 2, y: y - h, z: Z + 0.5, turn: 0, w, h, cut: 0.1 })
      y -= h + GAP
    }
    x += w + GAP
  }
  return out
}
/** Desks with their screens: place, turn, and for each screen its place on the desk, its size and whether it shows a picture. */
const DESKS: { at: [number, number]; turn: number; w: number; screens: { x: number; w: number; h: number; turn: number; art: boolean }[] }[] = [
  { at: [MID, -5.3], turn: 0, w: 3.5, screens: [{ x: -1.14, w: 0.86, h: 0.46, turn: 0.2, art: false }, { x: -0.36, w: 0.5, h: 0.54, turn: 0, art: true }, { x: 0.36, w: 0.72, h: 0.46, turn: 0, art: false }, { x: 1.18, w: 0.72, h: 0.54, turn: -0.2, art: true }] },
  { at: [-4.75, -4.9], turn: 0.3, w: 2.5, screens: [{ x: -0.62, w: 0.98, h: 0.62, turn: 0.12, art: true }, { x: 0.52, w: 0.86, h: 0.5, turn: -0.1, art: false }] },
  { at: [1.95, -4.9], turn: -0.3, w: 2.5, screens: [{ x: -0.62, w: 0.6, h: 0.62, turn: 0.1, art: true }, { x: 0.42, w: 1.02, h: 0.56, turn: -0.12, art: true }] },
]
const TOP = 0.74
const onDesk = DESKS.flatMap((d) => d.screens.map((q) => {
  const c = Math.cos(d.turn), n = Math.sin(d.turn), z = -0.16 + Math.abs(q.x) * 0.12
  return { art: q.art, slot: { x: d.at[0] + q.x * c + z * n, y: TOP + 0.32, z: d.at[1] - q.x * n + z * c, turn: d.turn + q.turn, w: q.w, h: q.h, cut: 0.06 } as Slot }
}))
/** Every screen that shows a character, the large one in the middle first. */
export const SCREENS: Slot[] = (() => { const m = mosaic(); return [m[3], m[0], m[6], m[1], m[5], m[2], m[4], ...onDesk.filter((q) => q.art).map((q) => q.slot)] })()

const noise = (n: number) => { const v = Math.sin(n * 91.7) * 4375.5; return v - Math.floor(v) }

/** A screen in a thin case, drawn in place. */
function screen(s: Sketch, o: Slot, inside: () => void) {
  s.at([o.x, o.y, o.z], () => {
    panel(s, o.w, o.h, o.cut, 0.07)
    inside()
  }, [0, o.turn, 0])
}
const emblem = (s: Sketch, o: Slot) => s.at([0, o.h / 2, 0.006], () => s.ring(Math.min(o.w, o.h) * 0.24, 0, 'hair', 0, Math.PI * 2, 48), [Math.PI / 2, 0, 0])

/** What a screen shows that has no picture: a few lines of text and a curve. */
function readout(s: Sketch, o: Slot, seed: number) {
  outlineAt(s, outline(o.w, o.h, o.cut, 0.05), 0.006, 'detail')
  const x = -o.w / 2 + 0.12, w = o.w - 0.24
  for (let i = 0; i < 3; i++) s.line([[x, o.h - 0.14 - i * 0.07, 0.008], [x + w * (0.25 + noise(seed + i) * 0.3), o.h - 0.14 - i * 0.07, 0.008]], 'hair')
  s.line(Array.from({ length: 22 }, (_, i) => V(x + (w * i) / 21, 0.13 + (0.06 + 0.13 * noise(seed + Math.floor(i / 3))) * (1 + Math.sin(i * 0.9 + seed)) * 0.6, 0.008)), 'detail')
  s.sheet((u, v) => V(x + w * (0.72 + u * 0.28), o.h - 0.29 + v * 0.17, 0.008), 1, 1, 'ember')
}

/** The office: a wall of screens, two desks full of them, and racks that hum along the sides. */
export function buildOffice() {
  const s = new Sketch()
  plate(s, X0, X1, Z, 0, 0)
  joints(s, X0, X1, Z, 0, 1.6)
  plate(s, X0, X1, Z, 0, H)
  s.at([0, 0, Z], () => {
    wall(s, X0, X1, H)
    strip(s, [X0 + 1.2, 0.16, 0.01], [X1 - 1.2, 0.16, 0.01], [0, 0.045, 0])
  })
  // the frame that carries the large screens, and its cables
  for (const x of [-4.9, -2.9, 0.1, 2.1]) s.at([x, 2.1, Z + 0.3], () => s.box(0.1, 4.2, 0.12, { weight: 'edge' }))
  for (const y of [1.9, 3.5]) s.at([MID, y, Z + 0.38], () => s.box(8.2, 0.08, 0.06, { weight: 'edge' }))
  for (const [a, b] of [[-3.7, -3.2], [-2.2, -2.5], [0.4, 0.9]]) s.line(Array.from({ length: 13 }, (_, i) => { const t = i / 12; return V(a + (b - a) * t * t, 1.5 * (1 - t) ** 1.6 + 0.01, Z + 0.4 + 0.5 * t * t) }), 'hair')
  for (const o of mosaic()) screen(s, o, () => emblem(s, o))

  DESKS.forEach((d, k) => s.at([d.at[0], 0, d.at[1]], () => {
    const w = d.w / 2
    // the top is one slab, bent a little towards whoever works here
    const bend = (x: number) => 0.12 * (x / w) ** 2
    s.loft([-1, -0.5, 0, 0.5, 1].map((t) => [[0.42, TOP - 0.06], [0.42, TOP], [-0.42, TOP], [-0.42, TOP - 0.06]].map(([z, y]) => V(t * w, y, z + bend(t * w)))), { weight: 'contour', crease: 16 })
    for (const x of [-w + 0.36, w - 0.36]) s.at([x, (TOP - 0.06) / 2, 0.08], () => s.box(0.46, TOP - 0.06, 0.6, { weight: 'edge' }))
    s.at([0, 0.46, -0.24], () => s.box(d.w - 1.2, 0.44, 0.04, { weight: 'edge' }))
    strip(s, [-w + 0.75, TOP - 0.13, -0.21], [w - 0.75, TOP - 0.13, -0.21], [0, 0.035, 0])
    // a keyboard
    s.at([k === 1 ? 0.1 : -0.1, TOP + 0.015, 0.24], () => s.box(0.56, 0.03, 0.18, { weight: 'edge' }))
  }, [0, d.turn, 0]))
  onDesk.forEach(({ slot, art }, i) => {
    s.at([slot.x, TOP, slot.z], () => {
      s.at([0, 0.012, -0.1], () => s.box(0.3, 0.024, 0.22, { weight: 'edge' }))
      s.at([0, 0.24, -0.13], () => s.box(0.06, 0.46, 0.05, { weight: 'edge' }))
    }, [0, slot.turn, 0])
    screen(s, slot, () => (art ? emblem(s, slot) : readout(s, slot, i * 3.7)))
  })

  // racks along both sides
  for (const [x, turn] of [[X0, Math.PI / 2], [X1, -Math.PI / 2]] as const) s.at([x, 0, (Z + IN) / 2], () => {
    wall(s, (Z - IN) / 2, (IN - Z) / 2, H)
    for (let i = 0; i < 6; i++) s.at([-3.6 + i * 1.44, 0, 0.3], () => {
      s.at([0, 1.55, 0], () => s.box(1.3, 3.1, 0.6, { weight: 'contour' }))
      for (let r = 0; r < 9; r++) {
        s.line([[-0.55, 0.3 + r * 0.3, 0.304], [0.55, 0.3 + r * 0.3, 0.304]], 'hair')
        if (noise(i * 9 + r + x) > 0.55) { const a = -0.5 + noise(r + i * 3) * 0.6; s.sheet((u, v) => V(a + u * 0.18, 0.42 + r * 0.3 + v * 0.035, 0.305), 1, 1, 'ember') }
      }
    })
  }, [0, turn, 0])
  // long lights in the ceiling, running back into the room
  for (const x of [-4.6, MID, 1.8]) {
    s.at([x, H - 0.06, Z / 2], () => s.box(0.34, 0.12, -Z - 1.4, { weight: 'edge' }))
    s.pane('ember', new THREE.PlaneGeometry(0.1, -Z - 1.7).rotateX(Math.PI / 2).translate(x, H - 0.125, Z / 2))
  }
  return s.build()
}
