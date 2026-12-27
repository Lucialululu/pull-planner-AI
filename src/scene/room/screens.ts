import * as THREE from 'three'
import { Draw } from './draw'
import { type Slot } from './kit'
import { SHEETS } from './sheets'

/** One screen: a canvas that is drawn again and again, and the picture of it in the room. */
export function makeScreen({ sheet, seed, px, w, h }: Slot, sharp: number) {
  const { name, theme: T, rest, draw } = SHEETS[sheet], W = px, H = Math.round((px * h) / w)
  const canvas = document.createElement('canvas'), kept = new Map<string, HTMLCanvasElement>()
  canvas.width = Math.round(W * sharp)
  canvas.height = Math.round(H * sharp)
  const x = canvas.getContext('2d', { alpha: false })!
  x.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0)

  /** What lies under everything: the colour, and the bar with its name. */
  const ground = (d: Draw) => {
    const g = d.x.createRadialGradient(W / 2, H * 0.4, 0, W / 2, H * 0.4, W * 0.7)
    g.addColorStop(0, T.from ?? `rgba(${T.tint},.085)`)
    g.addColorStop(1, T.to ?? `rgba(${T.tint},0)`)
    d.box(0, 0, W, H, T.bg)
    d.box(0, 0, W, H, g)
    if (!name) return
    d.box(0, 0, W, 38, `rgba(${T.tint},.16)`)
    for (let i = 0; i < 3; i++) d.box(40 + i * 22, 13, 12, 12, [T.alt, T.main, T.mid][i])
    d.text(name, 116, 26, 20, T.hi, 'left', 700)
    for (let i = 0; i < 12; i++) d.box(W - 24 - i * 13, 13, 7, 12, i % 5 === 2 ? T.alt : i < 7 ? T.main : T.low)
  }
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 8
  const screen = {
    sheet, map,
    /** when it is due again */
    due: 0,
    paint(t: number) {
      const d = new Draw(x, T, seed, t, kept)
      d.still('ground', seed, ground)
      draw(d, W, H)
      map.needsUpdate = true
      screen.due = t + rest
    },
  }
  screen.paint(0)
  return screen
}
export type Screen = ReturnType<typeof makeScreen>

/** Draws at most one screen again, the one that has waited longest, so that no picture takes long. */
export function paintNext(screens: Screen[], t: number) {
  let next: Screen | undefined
  for (const s of screens) if (s.due <= t && (!next || s.due < next.due)) next = s
  next?.paint(t)
}
