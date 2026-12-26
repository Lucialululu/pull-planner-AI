import sharp from 'sharp'

/** Portraits for the demo, drawn by this program: a figure in flat triangles, different for every number. */

type Rgb = [number, number, number]
const random = (seed: number) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
const hsl = (h: number, s: number, l: number): Rgb => { const f = (n: number) => { const k = (n + h / 30) % 12; return 255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1))) }; return [f(0), f(8), f(4)] }
const mix = (a: Rgb, b: Rgb, t: number) => a.map((v, i) => v + (b[i] - v) * Math.max(0, Math.min(1, t))) as Rgb
const inside = (x: number, y: number, cx: number, cy: number, rx: number, ry: number) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 < 1

const SIZE = 1000
const CELLS = 34

export async function portrait(seed: number): Promise<Buffer> {
  const r = random(seed * 7919)
  const pick = <T>(list: T[]) => list[Math.floor(r() * list.length)]
  const hue = pick([8, 16, 24, 36, 202, 216, 172, 350, 44])
  const ground = hsl(hue, 0.55, 0.09), glow = hsl(hue, 0.52, 0.4)
  const cloth = hsl(pick([hue, hue + 180, hue + 200, 222]) % 360, 0.12 + r() * 0.34, 0.16 + r() * 0.5), trim = hsl((hue + 20) % 360, 0.62, 0.6)
  const hair = hsl(pick([hue, 28, 215, 0]), 0.12 + r() * 0.45, 0.16 + r() * 0.62)
  const skin = hsl(18 + r() * 12, 0.42, 0.42 + r() * 0.36)
  const style = pick(['short', 'long', 'tails', 'helmet', 'hood', 'long', 'side'])
  const side = r() < 0.5 ? -1 : 1
  const moon = { x: 0.5 + side * (0.1 + r() * 0.14), y: 0.3 + r() * 0.14, r: 0.24 + r() * 0.1 }
  const wide = 0.2 + r() * 0.09, tail = 0.135 + r() * 0.03, fall = 0.66 + r() * 0.16

  /** What is at a point, from the front to the back; `part` names it. */
  let part = 0
  const is = (n: number, c: Rgb) => { part = n; return c }
  const colour = (x: number, y: number): Rgb => {
    const light = (c: Rgb, cx: number, w: number) => mix(mix(c, [255, 236, 214], 0.22), mix(c, ground, 0.72), 0.5 + ((x - cx) / w) * -side * 0.62 + (y - 0.4) * 0.35)
    const face = inside(x, y, 0.5, 0.36, 0.088, 0.122)
    const fringe = y < 0.325 + (x - 0.5) * side * 0.45
    if (style === 'helmet' && inside(x, y, 0.5, 0.35, 0.125, 0.15)) return Math.abs(y - 0.36 - (x - 0.5) ** 2 * 1.6) < 0.026 ? is(1, trim) : is(2, light(cloth, 0.5, 0.13))
    if (face && !fringe) return is(3, light(skin, 0.5, 0.1))
    if (style === 'hood' && inside(x, y, 0.5, 0.36, 0.165, 0.2) && !inside(x, y, 0.5, 0.37, 0.1, 0.13)) return is(4, light(cloth, 0.5, 0.17))
    if (inside(x, y, 0.5, 0.335, 0.118, 0.14) && (y < 0.42 || !face)) return is(5, light(hair, 0.5, 0.12))
    // each hangs from the head and becomes thin towards its end
    const swing = 0.105 + Math.sin(Math.max(0, y - 0.24) * 3.4) * tail * 0.7, thick = 0.052 * Math.min(1, (y - 0.24) * 14, (fall - y) * 4.5)
    if (style === 'tails' && y > 0.24 && Math.abs(Math.abs(x - 0.5) - swing) < thick) return is(6, light(hair, x < 0.5 ? 0.5 - swing : 0.5 + swing, 0.09))
    if (style === 'side' && y > 0.36 && Math.abs(side * (x - 0.5) - 0.09 - (y - 0.36) * 0.12) < 0.06 * Math.min(1, (fall + 0.06 - y) * 4)) return is(7, light(hair, 0.5 + side * 0.11, 0.1))
    // neck, collar, shoulders
    if (y > 0.44 && y < 0.56 && Math.abs(x - 0.5) < 0.042) return is(8, mix(skin, ground, 0.45))
    const slope = y < 0.52 ? 0 : Math.min(wide, 0.06 + (y - 0.52) * 2.1) + Math.max(0, y - 0.68) * 0.12
    if (Math.abs(x - 0.5) < slope) {
      const v = Math.abs(x - 0.5) - (0.86 - y) * 0.16
      if (y < 0.86 && Math.abs(v) < 0.013) return is(9, trim)
      if (side * (x - 0.5) > wide * 0.52 && y < 0.7) return is(10, light(mix(cloth, trim, 0.3), 0.5, 0.3))
      return is(v < 0 && y < 0.86 ? 11 : 12, light(v < 0 && y < 0.86 ? mix(cloth, ground, 0.5) : cloth, 0.5, 0.3))
    }
    if (style === 'long' && y > 0.33 && y < fall && Math.abs(x - 0.5) < 0.115 + (y - 0.33) * 0.42) return is(13, mix(hair, ground, 0.35))
    if (Math.hypot(x - moon.x, y - moon.y) < moon.r) return is(14, mix(glow, ground, 0.25 + ((x - moon.x) * -side + (y - moon.y)) * 1.7))
    return is(15, mix(ground, [8, 6, 5], y * 0.9))
  }

  const points = Array.from({ length: (CELLS + 1) ** 2 }, (_, k) => {
    const i = k % (CELLS + 1), j = Math.floor(k / (CELLS + 1)), rim = i === 0 || j === 0 || i === CELLS || j === CELLS
    const by = rim ? 0 : 0.4
    return [((i + (r() - 0.5) * by) / CELLS) * SIZE, ((j + (r() - 0.5) * by) / CELLS) * SIZE]
  })
  // corners close to an edge move onto it, so the triangles follow the shapes
  const at = (x: number, y: number) => { colour(x / SIZE, y / SIZE); return part }
  const step = SIZE / CELLS
  for (const p of points) {
    if (p[0] <= 0 || p[1] <= 0 || p[0] >= SIZE || p[1] >= SIZE) continue
    const here = at(p[0], p[1])
    let near = step * 0.62, to: number[] | null = null
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2
      for (let d = step * 0.06; d < near; d += step * 0.06) if (at(p[0] + Math.cos(a) * d, p[1] + Math.sin(a) * d) !== here) { near = d; to = [p[0] + Math.cos(a) * d, p[1] + Math.sin(a) * d]; break }
    }
    if (to) { p[0] = to[0]; p[1] = to[1] }
  }
  const out: string[] = []
  for (let j = 0; j < CELLS; j++) for (let i = 0; i < CELLS; i++) {
    const a = points[j * (CELLS + 1) + i], b = points[j * (CELLS + 1) + i + 1], c = points[(j + 1) * (CELLS + 1) + i + 1], d = points[(j + 1) * (CELLS + 1) + i]
    for (const t of (i + j) % 2 ? [[a, b, c], [a, c, d]] : [[a, b, d], [b, c, d]]) {
      const x = (t[0][0] + t[1][0] + t[2][0]) / 3 / SIZE, y = (t[0][1] + t[1][1] + t[2][1]) / 3 / SIZE
      const facet = 0.88 + r() * 0.24
      const fill = `rgb(${colour(x, y).map((v) => Math.round(Math.max(0, Math.min(255, v * facet)))).join()})`
      out.push(`<path d="M${t.map((p) => p.map((n) => n.toFixed(1)).join(' ')).join('L')}Z" fill="${fill}" stroke="${fill}"/>`)
    }
  }
  return sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}">${out.join('')}</svg>`)).png().toBuffer()
}
