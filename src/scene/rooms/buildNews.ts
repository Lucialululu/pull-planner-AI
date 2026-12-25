import * as THREE from 'three'
import { Sketch } from '../lines/Sketch'
import { gate, letters, outline, outlineAt, panel, shell } from './bay'

/** Where the two boards stand; also used for what the mouse can hit. */
export const BOARDS = [{ x: -3.1, turn: 0.16 }, { x: 3.1, turn: -0.16 }] as const
export const BOARD = { w: 2.7, h: 2.5, y: 1.5, z: -2.0 }

const noise = (n: number) => { const v = Math.sin(n * 91.7) * 4375.5; return v - Math.floor(v) }

/** One notice: a headline and a few lines of text, as lines. */
function notice(s: Sketch, x: number, y: number, w: number, h: number, seed: number, lit = false) {
  outlineAt(s, outline(w, h, 0.1).map(([a, b]) => [x + w / 2 + a, y + b]), 0.02, 'detail')
  const left = x + 0.12
  const full = w - 0.24
  s.line([[left, y + h - 0.2, 0.02], [left + full * (0.55 + noise(seed) * 0.3), y + h - 0.2, 0.02]], 'edge')
  for (let i = 0; y + h - 0.34 - i * 0.1 > y + 0.1; i++) s.line([[left, y + h - 0.34 - i * 0.1, 0.02], [left + full * (0.7 + noise(seed + i * 3.1) * 0.3), y + h - 0.34 - i * 0.1, 0.02]], 'hair')
  if (lit) s.sheet((u, v) => new THREE.Vector3(x + u * 0.05, y + v * (h - 0.1), 0.022), 1, 4, 'ember')
}

/** The news room: a board for what is announced and a board for what is only said, with the gate between them. */
export function buildNews() {
  const s = new Sketch()
  shell(s, { half: 5.4, wall: 'solid', strips: [[-5.1, -1.7], [1.7, 5.1]] })
  gate(s, 0)
  BOARDS.forEach(({ x, turn }, side) => {
    s.at([x, 0, BOARD.z], () => {
      // two legs, each on a foot that reaches forward
      for (const k of [-0.9, 0.9]) s.at([k, 0.04, 0.12], () => s.box(0.2, 0.08, 0.72, { weight: 'edge' }))
      for (const k of [-0.9, 0.9]) s.at([k, 0.85, -0.16], () => s.box(0.1, 1.7, 0.08, { weight: 'edge' }))
      s.at([0, BOARD.y, 0], () => {
        const { w, h } = BOARD
        panel(s, w, h, 0.3)
        const left = -w / 2 + 0.24
        if (side === 0) {
          letters(s, 'OFFICIAL', left + 0.02, h - 0.44, 0.012, 0.19)
          outlineAt(s, outline(w, h, 0.3, 0.09), 0.006, 'detail')
          // in order: one large, then a tidy grid
          notice(s, left, 1.0, 1.36, 0.82, 1, true)
          notice(s, left + 1.46, 1.0, 0.76, 0.82, 2)
          for (let i = 0; i < 3; i++) notice(s, left + i * 0.775, 0.22, 0.67, 0.68, 3 + i)
        } else {
          letters(s, 'LEAKS', left + 0.02, h - 0.44, 0.012, 0.19)
          // the inner line is broken, and the slips hang as they came in
          const edge = outline(w, h, 0.3, 0.09)
          edge.forEach(([ax, ay], i) => {
            const [bx, by] = edge[(i + 1) % edge.length]
            const n = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / 0.16))
            for (let k = 0; k < n; k++) s.line([[ax + ((bx - ax) * (k + 0.2)) / n, ay + ((by - ay) * (k + 0.2)) / n, 0.006], [ax + ((bx - ax) * (k + 0.75)) / n, ay + ((by - ay) * (k + 0.75)) / n, 0.006]], 'detail')
          })
          for (const [nx, ny, nw, nh, r, seed] of [[-0.62, 1.5, 0.84, 0.56, 0.09, 11], [0.5, 1.4, 0.96, 0.72, -0.07, 12], [-0.52, 0.6, 1.0, 0.66, -0.05, 13], [0.68, 0.52, 0.68, 0.54, 0.12, 14]]) {
            s.at([nx, ny, 0], () => notice(s, -nw / 2, -nh / 2, nw, nh, seed), [0, 0, r])
          }
        }
      })
    }, [0, turn, 0])
  })
  return s.build()
}
