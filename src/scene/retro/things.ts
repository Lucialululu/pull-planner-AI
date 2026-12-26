import * as THREE from 'three'
import type { Sketch } from '../lines/Sketch'
import { dice } from './props'
import { BRICK, CREAM, DARK, FRAME, INK, MUSTARD, PALE, PLUM, RUST, SAND, SHELL, TAN, TEAL, TRIM, WINE } from './tones'

type P = [number, number, number]
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)

// ------------------------------------------------------------------ paper

export type Paper = 'text' | 'planet' | 'hills' | 'ask' | 'plot' | 'note'
/** One sheet, facing z, its middle at the origin: a page, a photo, or a note. `glow`: it is a window on a display and shines by itself. */
export function paper(s: Sketch, w: number, h: number, kind: Paper, seed: number, hex = CREAM, glow = false) {
  const d = dice(seed), skin = glow ? 'light' : 'plain', ink = glow ? '#b9a596' : '#5b4640'
  const rect = (x: number, y: number, a: number, b: number, z: number, c: string) => s.paint(skin, c, () => s.solid(new THREE.PlaneGeometry(a, b).translate(x, y, z)))
  rect(0, 0, w, h, 0, hex)
  const left = -w / 2 + 0.08, full = w - 0.16
  const lines = (top: number) => { for (let y = top; y > -h / 2 + 0.07; y -= 0.09) { const long = full * d(0.6, 1); rect(left + long / 2, y, long, 0.035, 0.02, ink) } }
  if (kind === 'text' || kind === 'note') {
    if (kind === 'text') rect(left + full * 0.33, h / 2 - 0.12, full * 0.66, 0.08, 0.02, glow ? '#e8763a' : '#8f2f1f')
    lines(h / 2 - (kind === 'text' ? 0.26 : 0.1))
  } else if (kind === 'ask') {
    const u = Math.min(w, h) / 7
    for (const [x, y] of [[-1, 2], [0, 2], [1, 1], [0, 0], [0, -2]]) rect(x * u, y * u, u * 1.15, u * 1.15, 0.02, BRICK)
  } else {
    // a picture with a pale border
    const a = w - 0.12, b = h - 0.12
    rect(0, 0, a, b, 0.018, kind === 'plot' ? '#2b2024' : kind === 'planet' ? '#2a1826' : '#b9673f')
    const shape = (g: THREE.BufferGeometry, z: number, c: string) => s.paint(skin, c, () => s.solid(g.translate(0, 0, z)))
    if (kind === 'planet') {
      shape(new THREE.CircleGeometry(b * 0.32, 9).translate(a * d(-0.12, 0.12), b * d(-0.08, 0.08), 0), 0.036, [TEAL, '#c0704a', PLUM][seed % 3])
      for (let i = 0; i < 5; i++) shape(new THREE.PlaneGeometry(0.035, 0.035).translate(a * d(-0.45, 0.45), b * d(-0.45, 0.45), 0), 0.03, CREAM)
    } else if (kind === 'hills') {
      shape(new THREE.CircleGeometry(b * 0.16, 7).translate(a * 0.18, b * 0.14, 0), 0.03, '#f0cf9a')
      const hill = new THREE.Shape([[-a / 2, -b / 2], [a / 2, -b / 2], [a / 2, -b * 0.16], [a * 0.16, -b * 0.02], [-a * 0.08, -b * 0.26], [-a * 0.3, b * 0.06], [-a / 2, -b * 0.12]].map(([x, y]) => new THREE.Vector2(x, y)))
      shape(new THREE.ShapeGeometry(hill), 0.042, '#4b2230')
    } else for (let i = 0; i < 6; i++) { const up = b * d(0.2, 0.8); shape(new THREE.PlaneGeometry(a / 9, up).translate(-a * 0.4 + (i * a) / 6.2, -b / 2 + up / 2 + 0.02, 0), 0.03, i === 4 ? '#e8763a' : TEAL) }
  }
}
/** A pin in a board. */
export const pin = (s: Sketch, x: number, y: number, z: number, hex = '#d8412a') => s.paint('light', hex, () => s.at([x, y, z], () => s.solid(new THREE.OctahedronGeometry(0.045))))
/** A thread from pin to pin, sagging a little. */
export function thread(s: Sketch, points: [number, number][], z: number, hex = '#c8321f') {
  s.paint('light', hex, () => {
    for (let i = 0; i + 1 < points.length; i++) {
      const [ax, ay] = points[i], [bx, by] = points[i + 1], l = Math.hypot(bx - ax, by - ay), nx = (-(by - ay) / l) * 0.022, ny = ((bx - ax) / l) * 0.022
      s.sheet((u, v) => { const k = v * 2 - 1; return V(ax + (bx - ax) * u + nx * k, ay + (by - ay) * u + ny * k - 0.09 * l * u * (1 - u), z) }, 4, 1)
    }
  })
}
/** A few sheets on a floor or table, each turned its own way. */
export function scattered(s: Sketch, list: [x: number, z: number, turn: number, kind: Paper][], y = 0.03) {
  list.forEach(([x, z, turn, kind], i) => s.at([x, y + i * 0.004, z], () => s.at([0, 0, 0], () => paper(s, 0.36, 0.46, kind, i + 60, i % 3 ? CREAM : TAN), [-Math.PI / 2, 0, 0]), [0, turn, 0]))
}
/** Papers in a tied bundle. */
export function bundle(s: Sketch, at: P, turn: number, high = 0.3) {
  s.at(at, () => {
    const n = Math.round(high / 0.1)
    for (let i = 0; i < n; i++) s.at([((i * 7) % 3 - 1) * 0.015, 0.05 + i * 0.1, 0], () => s.paint('plain', i % 2 ? CREAM : '#cdb99c', () => s.box(0.62, 0.1, 0.46)), [0, ((i * 5) % 3 - 1) * 0.05, 0])
    s.paint('plain', BRICK, () => { s.at([0, high / 2, 0], () => { s.box(0.07, high + 0.03, 0.5); s.box(0.66, high + 0.03, 0.06) }) })
  }, [0, turn, 0])
}

// ------------------------------------------------------------------ desks

const BOOKS = [RUST, TEAL, SAND, PLUM, '#5f6f4a', WINE, MUSTARD, '#3f5f5c']
/** Books lying on each other. */
export function books(s: Sketch, at: P, n: number, seed: number) {
  const d = dice(seed)
  s.at(at, () => { let y = 0; for (let i = 0; i < n; i++) { const h = d(0.05, 0.09), w = d(0.3, 0.4); s.at([d(-0.03, 0.03), y + h / 2, d(-0.03, 0.03)], () => { s.paint('plain', BOOKS[Math.floor(d(0, 8))], () => s.box(w, h, 0.28)); s.paint('plain', CREAM, () => s.at([0.012, 0, 0], () => s.box(w - 0.012, h * 0.55, 0.292))) }, [0, d(-0.5, 0.5), 0]); y += h } })
}
/** Books standing in a row along x; the last one leans. */
export function bookRow(s: Sketch, at: P, n: number, seed: number) {
  const d = dice(seed)
  s.at(at, () => { let x = 0; for (let i = 0; i < n; i++) { const w = d(0.05, 0.1), h = d(0.26, 0.4), last = i === n - 1; s.at([x + w / 2 + (last ? 0.09 : 0), h / 2 - (last ? 0.012 : 0), 0], () => s.paint('plain', BOOKS[Math.floor(d(0, 8))], () => s.box(w, h, 0.26)), [0, 0, last ? 0.3 : 0]); x += w + 0.006 } })
}
/** Data tapes, stacked by someone in a hurry. */
export function tapes(s: Sketch, at: P, n: number, seed: number) {
  const d = dice(seed)
  s.at(at, () => { for (let i = 0; i < n; i++) s.at([d(-0.04, 0.04), 0.045 + i * 0.09, d(-0.03, 0.03)], () => { s.paint('plain', [DARK, '#3f5f5c', WINE][i % 3], () => s.box(0.36, 0.085, 0.24)); s.paint('plain', i % 2 ? CREAM : MUSTARD, () => s.at([-0.05, 0, 0.12], () => s.box(0.16, 0.05, 0.012))) }, [0, d(-0.4, 0.4), 0]) })
}
export function keyboard(s: Sketch, at: P, turn: number) {
  s.at(at, () => {
    s.paint('plain', SHELL, () => s.at([0, 0.025, 0], () => s.box(0.62, 0.05, 0.24)))
    s.paint('plain', DARK, () => { for (const z of [-0.055, 0.045]) s.at([-0.04, 0.055, z], () => s.box(0.48, 0.02, 0.07)) })
    s.paint('light', '#d8602f', () => s.at([0.26, 0.055, -0.05], () => s.box(0.05, 0.02, 0.06)))
  }, [0, turn, 0])
}
/** A cable through points, hanging or lying. */
export function cable(s: Sketch, points: P[], hex = INK, r = 0.03) {
  const c = new THREE.CatmullRomCurve3(points.map((p) => V(...p)), false, 'centripetal').getSpacedPoints(points.length * 4)
  s.paint('plain', hex, () => { for (let i = 0; i + 1 < c.length; i++) s.bar(c[i].toArray() as P, c[i + 1].toArray() as P, r, { sides: 4 }) })
}
/** A desk lamp with two joints; its light looks along z and down. */
export function deskLamp(s: Sketch, at: P, turn: number, hex = RUST) {
  s.at(at, () => {
    s.paint('metal', TRIM, () => { s.drum(0.13, 0.11, 0.04, { sides: 7 }); s.bar([0, 0.04, 0], [0, 0.36, -0.14], 0.022, { sides: 4 }); s.bar([0, 0.36, -0.14], [0, 0.6, 0.08], 0.022, { sides: 4 }) })
    s.at([0, 0.6, 0.1], () => { s.paint('plain', hex, () => s.lathe([[0.15, -0.12], [0.06, 0.06], [0.001, 0.07]], { sides: 7 })); s.pane('ember', new THREE.CircleGeometry(0.12, 7).rotateX(Math.PI / 2).translate(0, -0.1, 0)) }, [-0.35, 0, 0])
  }, [0, turn, 0])
}
/** A printer with a slot on top, and what it has already printed in a tray at its front. */
export function printer(s: Sketch, at: P, turn: number) {
  s.at(at, () => {
    s.paint('plain', SHELL, () => { s.at([0, 0.13, 0], () => s.box(0.6, 0.26, 0.42)); s.at([0, 0.29, -0.13], () => s.box(0.6, 0.08, 0.16)) })
    s.paint('plain', INK, () => { s.at([0, 0.265, 0.02], () => s.box(0.44, 0.012, 0.05)); s.at([0, 0.09, 0.21], () => s.box(0.46, 0.06, 0.012)) })
    s.pane('ember', new THREE.PlaneGeometry(0.08, 0.05).translate(0.22, 0.19, 0.218))
    // one long strip that nobody tore off
    const way = [[0.09, 0.2], [0.05, 0.36], [-0.12, 0.42], [-0.42, 0.44], [-0.7, 0.5], [-0.76, 0.72], [-0.75, 0.95]]
    s.paint('plain', CREAM, () => { for (let i = 0; i + 1 < way.length; i++) s.sheet((u, v) => V((u - 0.5) * 0.36, way[i][0] + (way[i + 1][0] - way[i][0]) * v, way[i][1] + (way[i + 1][1] - way[i][1]) * v), 1, 1) })
    s.paint('plain', '#8a6b60', () => { for (let i = 0; i < 4; i++) s.at([-0.03 + (i % 2) * 0.04, -0.16 - i * 0.09, 0.455], () => s.box(0.22, 0.035, 0.012)) })
  }, [0, turn, 0])
}
/** A cabinet of machines: rows with slits; the lamps come from `blinking`. */
export function rack(s: Sketch, w: number, h: number, seed: number) {
  const d = dice(seed)
  s.paint('metal', '#4a4148', () => s.at([0, h / 2, 0], () => s.box(w, h, 0.6)))
  s.paint('plain', INK, () => s.at([0, h / 2, 0.3], () => s.box(w - 0.2, h - 0.24, 0.02)))
  for (let y = 0.2, i = 0; y < h - 0.42; y += 0.3, i++) {
    s.paint('metal', i % 3 === 1 ? '#6b5a58' : DARK, () => s.at([0, y + 0.13, 0.32], () => s.box(w - 0.26, 0.25, 0.04)))
    if (d() > 0.35) s.paint('plain', INK, () => { for (const k of [0, 1]) s.at([d(-0.1, 0.1) + w * 0.1, y + 0.09 + k * 0.09, 0.345], () => s.box(w * 0.4, 0.035, 0.012)) })
    else s.paint('plain', [TEAL, SAND][i % 2], () => { for (let k = 0; k < 4; k++) s.at([-w * 0.05 + k * 0.12, y + 0.13, 0.345], () => s.box(0.08, 0.17, 0.02)) })
  }
}
/** The lamps of such a cabinet; `part` of `parts` keeps some of them for each rhythm. */
export function rackLamps(s: Sketch, w: number, h: number, part: number, parts: number) {
  let n = 0
  for (let y = 0.2; y < h - 0.42; y += 0.3) for (let k = 0; k < 2; k++) if (n++ % parts === part) s.pane('ember', new THREE.PlaneGeometry(0.07, 0.07).translate(-w / 2 + 0.24 + k * 0.13, y + 0.13, 0.36))
}
/** Small lamps on a wire that sags between hooks. */
export function lights(s: Sketch, hooks: P[], sag: number) {
  const hue = ['#ffd9a0', '#f0965a', '#ffd9a0', '#e2705a', '#8fc4b8']
  let n = 0
  for (let i = 0; i + 1 < hooks.length; i++) {
    const a = V(...hooks[i]), b = V(...hooks[i + 1]), m = Math.max(3, Math.round(a.distanceTo(b) / 0.34))
    const on = (t: number) => a.clone().lerp(b, t).add(V(0, -4 * sag * t * (1 - t), 0))
    s.paint('plain', INK, () => { for (let k = 0; k < m; k++) s.bar(on(k / m).toArray() as P, on((k + 1) / m).toArray() as P, 0.018, { sides: 3 }) })
    for (let k = 0; k < m; k++) { const q = on((k + 0.5) / m); s.paint('light', hue[n++ % 5], () => s.at([q.x, q.y - 0.07, q.z], () => s.solid(new THREE.OctahedronGeometry(0.055)))) }
  }
}
/** A low round table. */
export function lowTable(s: Sketch, r: number, h: number) {
  s.paint('plain', SHELL, () => s.lathe([[r * 0.6, 0], [r * 0.42, 0.1], [r * 0.42, h - 0.14], [r, h - 0.08], [r, h], [0.001, h]], { sides: 9 }))
  s.pane('ember', new THREE.CylinderGeometry(r + 0.01, r + 0.01, 0.035, 9, 1, true).translate(0, h - 0.04, 0))
}
/** A shelf of two boards on a wall, `w` wide, with books, a box and a plant pot's place left free. */
export function shelf(s: Sketch, w: number, seed: number) {
  s.paint('metal', FRAME, () => { for (const y of [0, 0.62]) s.at([0, y, 0.17], () => s.box(w, 0.06, 0.34)) })
  bookRow(s, [-w / 2 + 0.1, 0.03, 0.17], 7, seed)
  tapes(s, [w / 2 - 0.3, 0.03, 0.17], 4, seed + 1)
  bookRow(s, [-0.1, 0.65, 0.17], 5, seed + 2)
  s.paint('plain', PALE, () => s.at([-w / 2 + 0.32, 0.79, 0.17], () => s.box(0.36, 0.28, 0.26)))
}
