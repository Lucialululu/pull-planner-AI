import * as THREE from 'three'

/** Small textures for the low-poly rooms, worked out here so that nothing is borrowed. Each is a grey pattern; the colour comes from the shape. */
export const SKINS = ['plain', 'panel', 'tile', 'metal', 'cloth', 'carpet', 'leaf', 'bark', 'ribs', 'crate', 'ceiling', 'cork', 'light'] as const
export type Skin = (typeof SKINS)[number]
/** Texels per metre. */
export const DENSITY: Record<Skin, number> = { plain: 16, panel: 16, tile: 12, metal: 16, cloth: 20, carpet: 14, leaf: 24, bark: 24, ribs: 16, crate: 40, ceiling: 12, cork: 20, light: 16 }

const N = 64
const hash = (x: number, y: number, k = 0) => { const v = Math.sin(x * 127.1 + y * 311.7 + k * 74.7) * 43758.5453; return v - Math.floor(v) }
const mod = (a: number, n: number) => ((a % n) + n) % n
/** Soft blotches of about `step` texels that repeat with the texture. */
function blotch(x: number, y: number, step: number, k: number) {
  const n = N / step, X = x / step, Y = y / step, i = Math.floor(X), j = Math.floor(Y), u = X - i, v = Y - j
  const at = (a: number, b: number) => hash(mod(a, n), mod(b, n), k)
  return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v
}
const worn = (x: number, y: number, k: number) => 0.92 + 0.12 * blotch(x, y, 16, k) + 0.05 * blotch(x, y, 4, k + 1) - 0.04 * hash(x, y, k)

const DRAW: Record<Skin, (x: number, y: number) => number> = {
  plain: (x, y) => worn(x, y, 1),
  panel: (x, y) => {
    // smooth hull plates, four metres high: a ribbed foot, a tall plate with a sunken field, and a band of slits
    const u = x % 32, col = x >> 5
    if (y < 8) return y === 7 ? 1.25 : u % 4 === 0 ? 0.62 : 0.85
    if (y === 8 || y === 45) return 0.6
    if (y > 45) {
      if (u === 0) return 0.72
      const slit = y > 51 && y < 59 && (y - 52) % 3 === 0 && u > 5 && u < (col ? 27 : 15)
      return slit ? 0.55 : y === 63 ? 0.7 : y === 46 ? 1.18 : 1.02
    }
    if (u === 0) return 0.7
    if (u === 1) return 1.18
    // the field has two cut corners, like the cards and buttons
    const l = u - 6, r = 27 - u, d = y - 13, e = 40 - y
    const within = l >= 0 && r >= 0 && d >= 0 && e >= 0 && l + e > 4 && r + d > 4
    if (within) return l === 0 || e === 0 || l + e === 5 ? 0.66 : r === 0 || d === 0 || r + d === 5 ? 1.16 : 0.86 * worn(x, y, 5)
    return worn(x, y, 6)
  },
  tile: (x, y) => {
    // large polished plates with a small stud where four of them meet
    const u = x % 32, v = y % 32, U = Math.min(u, 32 - u), W = Math.min(v, 32 - v)
    if (U + W < 5) return U + W === 4 ? 0.62 : 1.15
    if (u === 0 || v === 0) return 0.66
    return ((x >> 5) + (y >> 5)) % 2 ? 0.98 * worn(x, y, 7) : 0.88 * worn(x, y, 8)
  },
  metal: (x, y) => 0.92 + 0.1 * hash(0, y >> 1, 4) + 0.04 * hash(x >> 3, y, 5),
  cloth: (x, y) => (((x >> 1) + (y >> 1)) % 2 ? 1 : 0.8) * worn(x, y, 11),
  carpet: (x, y) => { const z = mod(x + Math.abs((y % 16) - 8), 16); return (z < 3 ? 0.55 : z === 8 ? 1.25 : 0.95) * (0.88 + 0.2 * hash(x, y, 12)) },
  leaf: (x, y) => (x % 8 === 0 ? 1.2 : 0.8 + 0.25 * hash(x >> 1, y >> 2, 13)),
  bark: (x, y) => 0.65 + 0.4 * hash(x >> 1, y >> 3, 14) - (y % 9 === 0 ? 0.25 : 0),
  ribs: (x, y) => { const u = x % 32; return u === 0 ? 0.7 : u === 1 ? 1.16 : u % 8 === 4 && y % 16 === 4 ? 0.6 : worn(x, y, 15) },
  crate: (x, y) => {
    const u = x % 32, v = y % 32, rim = u < 4 || v < 4 || u > 27 || v > 27
    if (u === 4 || v === 4 || u === 27 || v === 27 || u === 0 || v === 0) return 0.45
    return (rim ? 1.1 : v % 6 < 2 && u > 8 && u < 23 ? 0.6 : 0.85) * worn(x, y, 17)
  },
  ceiling: (x, y) => { const u = x % 32, v = y % 32; return u < 3 || v < 3 ? (u === 2 || v === 2 ? 1.35 : 1.1) : 0.72 * worn(x, y, 19) },
  cork: (x, y) => 0.8 + 0.3 * hash(x, y, 21) - (hash(x >> 1, y >> 1, 22) > 0.86 ? 0.3 : 0),
  light: () => 1, // shines by itself: lamps, displays
}

let made: THREE.DataArrayTexture | null = null
/** All of them in one stack, with hard pixels. */
export function skinStack() {
  if (made) return made
  const data = new Uint8Array(N * N * 4 * SKINS.length)
  SKINS.forEach((name, k) => {
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) data.fill(Math.max(0, Math.min(255, DRAW[name](x, y) * 170)), (k * N * N + y * N + x) * 4, (k * N * N + y * N + x) * 4 + 4)
  })
  made = new THREE.DataArrayTexture(data, N, N, SKINS.length)
  made.wrapS = made.wrapT = THREE.RepeatWrapping
  made.magFilter = THREE.NearestFilter
  made.minFilter = THREE.NearestMipmapNearestFilter
  made.generateMipmaps = true
  made.needsUpdate = true
  return made
}
