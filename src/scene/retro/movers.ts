import * as THREE from 'three'
import { Sketch, type Built } from '../lines/Sketch'
import { world } from './props'
import { DARK, FRAME, INK, PALE, SHELL, TEAL, TRIM } from './tones'

/** What moves: its shape, and where it is at a time in seconds, measured in its room. */
export type Mover = { built: Built; move: (t: number, o: THREE.Object3D) => void }
export const make = (fn: (s: Sketch) => void) => { const s = new Sketch(); fn(s); return s.build() }
type P = [number, number, number]

/** Small lamps that go on and off, each in its own slow rhythm. `s` draws one group. */
export const blinking = (fn: (s: Sketch) => void, every: number, on: number, from = 0): Mover => ({ built: make(fn), move: (t, o) => { o.visible = (t + from) % every < on } })

/** A ball with one eye that floats in place and looks about. */
export function drone(at: P, look: number): Mover {
  return {
    built: make((s) => {
      s.paint('metal', PALE, () => s.solid(new THREE.IcosahedronGeometry(0.2, 1)))
      s.paint('plain', INK, () => s.at([0, 0.01, 0.15], () => s.solid(new THREE.CylinderGeometry(0.11, 0.13, 0.1, 8).rotateX(Math.PI / 2))))
      s.paint('light', '#ffb36a', () => s.solid(new THREE.CircleGeometry(0.06, 6).translate(0, 0.01, 0.21)))
      s.paint('metal', TRIM, () => {
        for (const k of [-1, 1]) { s.bar([k * 0.18, 0.02, 0], [k * 0.36, 0.08, -0.02], 0.025, { sides: 4 }); s.at([k * 0.4, 0.1, -0.02], () => s.lathe([[0.13, 0], [0.13, 0.05], [0.05, 0.07]], { sides: 7 })) }
        s.bar([0.03, 0.18, -0.04], [0.06, 0.38, -0.08], 0.014, { sides: 3 })
      })
    }),
    move: (t, o) => {
      o.position.set(at[0] + 0.22 * Math.sin(t * 0.31), at[1] + 0.07 * Math.sin(t * 1.1), at[2] + 0.12 * Math.sin(t * 0.23 + 1))
      o.rotation.set(0.08 * Math.sin(t * 0.7), look + 0.75 * Math.sin(t * 0.37) + 0.2 * Math.sin(t * 1.3), 0.05 * Math.sin(t * 0.9), 'YXZ')
    },
  }
}

/** A robot the size of a cat. It sits, looks around, and its tail sways. */
export function cat([x, y, z]: P, turn: number): Mover[] {
  const c = Math.cos(turn), n = Math.sin(turn), place = (o: THREE.Object3D, a: number, b: number, d: number) => o.position.set(x + a * c + d * n, y + b, z - a * n + d * c)
  const body = make((s) => {
    s.paint('plain', SHELL, () => {
      s.loft([[0.2, 0.1, 0.06], [0.24, 0.17, 0.2], [0.17, 0.14, 0.38], [0.1, 0.09, 0.5]].map(([w, d, h], i) => [[w, -d], [w * 0.5, -d * 1.3], [-w * 0.5, -d * 1.3], [-w, -d], [-w * 0.8, d], [w * 0.8, d]].map(([a, b]) => new THREE.Vector3(a, h, b - 0.12 + i * 0.055))))
      for (const k of [-1, 1]) { s.bar([k * 0.1, 0.36, 0.08], [k * 0.11, 0.03, 0.17], 0.045, { sides: 5 }); s.at([k * 0.11, 0.03, 0.2], () => s.box(0.1, 0.06, 0.15)) }
    })
    s.paint('metal', TEAL, () => s.at([0, 0.49, 0.06], () => s.drum(0.12, 0.11, 0.05, { sides: 7 })))
    s.pane('ember', new THREE.PlaneGeometry(0.07, 0.07).translate(0, 0.33, 0.145))
  })
  const head = make((s) => {
    s.paint('plain', PALE, () => {
      s.at([0, 0.12, 0.02], () => s.box(0.34, 0.24, 0.26))
      for (const k of [-1, 1]) s.at([k * 0.115, 0.23, 0], () => s.drum(0.075, 0.012, 0.15, { sides: 4 }))
    })
    s.paint('plain', INK, () => s.at([0, 0.12, 0.155], () => s.box(0.27, 0.16, 0.02)))
    s.paint('light', '#ffd9a0', () => { for (const k of [-1, 1]) s.solid(new THREE.PlaneGeometry(0.055, 0.09).translate(k * 0.07, 0.13, 0.18)) })
  })
  const tail = make((s) => {
    const p: P[] = [[0, 0, 0], [0, 0.04, -0.2], [0, 0.2, -0.33], [0, 0.4, -0.32]]
    s.paint('ribs', FRAME, () => { for (let i = 0; i < 3; i++) s.bar(p[i], p[i + 1], 0.035, { sides: 4 }) })
    s.pane('ember', new THREE.OctahedronGeometry(0.055).translate(0, 0.44, -0.31))
  })
  return [
    { built: body, move: (_, o) => { place(o, 0, 0, 0); o.rotation.y = turn } },
    { built: head, move: (t, o) => { place(o, 0, 0.53, 0.05); o.rotation.set(0.06 * Math.sin(t * 0.8), turn + 0.6 * Math.sin(t * 0.33) * Math.sin(t * 0.21 + 1), 0.12 * Math.sin(t * 0.45), 'YXZ') } },
    { built: tail, move: (t, o) => { place(o, 0, 0.1, -0.24); o.rotation.set(0, turn + 0.35 * Math.sin(t * 1.4), 0.25 * Math.sin(t * 1.4)) } },
  ]
}

/** A model of a sun with its planets; each arm turns at its own speed. */
export function orrery([x, y, z]: P): Mover[] {
  const arm = (r: number, size: number, hex: string, land: string, low: number, ring = false) => make((s) => {
    s.paint('metal', TRIM, () => { s.bar([0, low, 0], [r, low, 0], 0.028, { sides: 4 }); s.bar([r, low, 0], [r, 0, 0], 0.028, { sides: 4 }) })
    s.at([r, 0.02, 0], () => world(s, size, hex, land, r * 5))
    if (ring) s.paint('metal', FRAME, () => s.at([r, 0.02, 0], () => s.solid(new THREE.RingGeometry(size * 1.35, size * 1.85, 12).rotateX(-1.25))))
  })
  const turning = (built: Built, speed: number, from: number): Mover => ({ built, move: (t, o) => { o.position.set(x, y, z); o.rotation.y = from + t * speed } })
  const sun = make((s) => s.paint('light', '#ffb45e', () => s.solid(new THREE.IcosahedronGeometry(0.34, 1))))
  return [turning(sun, 0.1, 0), turning(arm(0.72, 0.13, '#d8b48c', '#b5784a', -0.42), 0.42, 0.6), turning(arm(1.25, 0.24, TEAL, '#d8b48c', -0.56), 0.25, 2.4), turning(arm(1.95, 0.34, '#c0704a', '#e0a878', -0.7, true), 0.14, 4.4)]
}

/** A sheet that comes out of a printer, stands a while, then slips to the floor. */
export function printout([x, y, z]: P, turn: number): Mover {
  const c = Math.cos(turn), n = Math.sin(turn)
  return {
    built: make((s) => {
      s.paint('plain', PALE, () => s.solid(new THREE.PlaneGeometry(0.34, 0.44)))
      s.paint('plain', DARK, () => { for (let i = 0; i < 4; i++) for (const side of [1, -1]) s.solid(new THREE.PlaneGeometry(i ? 0.24 : 0.16, 0.035).translate(i ? 0 : -0.04, 0.14 - i * 0.085, 0.02 * side)) })
    }),
    move: (t, o) => {
      const k = (t / 9) % 1, up = Math.min(1, k / 0.5), fall = Math.max(0, (k - 0.78) / 0.22)
      // it climbs in small steps, as printers do
      const out = Math.floor(up * 9) / 9, away = fall * 0.75, sway = Math.sin(fall * 9) * 0.12
      o.position.set(x + sway * c + away * n, y - 0.2 + out * 0.42 - fall * fall * (y + 0.1), z - sway * n + away * c)
      o.rotation.set(-0.25 - fall * 1.3, turn, sway * 1.5, 'YXZ')
    },
  }
}
