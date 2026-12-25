import * as THREE from 'three'
import { Sketch } from '../lines/Sketch'
import { eight, frame, hatch, joints, moved, plate, strip, wall, type Flat } from './parts'

export const HEIGHT = 9
const FRONT = 20, LEFT = -15, RIGHT = 15, BACK = -12
/** The gallery in front of the office: its floor, and how far it reaches. */
const UP = 4.1, EDGE = -3.4, SIDE = -3

/** The hall from above. */
const FLOOR: Flat = [[LEFT, FRONT], [LEFT, -5], [-4.6, -5], [-4.6, BACK], [10.6, BACK], [RIGHT, -3], [RIGHT, FRONT]]

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)

/** A handrail on posts, with two thin lines below it. */
function rail(s: Sketch, points: THREE.Vector3[], gap = 1.7) {
  for (let i = 0; i + 1 < points.length; i++) {
    const a = points[i], b = points[i + 1], n = Math.max(1, Math.round(a.distanceTo(b) / gap))
    const dir = b.clone().sub(a), across = V(-dir.z, 0, dir.x).normalize().multiplyScalar(0.05)
    s.loft([a, b].map((p) => [[1, 0.79], [1, 0.85], [-1, 0.85], [-1, 0.79]].map(([k, y]) => p.clone().addScaledVector(across, k).add(V(0, y, 0)))), { weight: 'contour', crease: 12 })
    for (let j = i ? 1 : 0; j <= n; j++) { const p = a.clone().lerp(b, j / n); s.line([p, p.clone().add(V(0, 0.79, 0))], 'edge') }
    for (const y of [0.27, 0.53]) s.line([a.clone().add(V(0, y, 0)), b.clone().add(V(0, y, 0))], 'hair')
  }
}

/** Open steps from the gallery down to the floor of the hall. */
function stairs(s: Sketch) {
  const n = 16, dx = 0.3, dy = UP / n, z0 = -10.4, z1 = -8.8
  for (let i = 0; i < n - 1; i++) s.at([SIDE + dx * (i + 0.5), UP - dy * (i + 1) - 0.035, (z0 + z1) / 2], () => s.box(dx + 0.06, 0.07, z1 - z0 - 0.12, { weight: 'edge' }))
  const from = V(SIDE, UP, 0), to = V(SIDE + dx * n, 0, 0)
  for (const z of [z0, z1]) {
    s.loft([-0.04, 0.04].map((k) => [[0, 0.04], [0, -0.34], [1, -0.02], [1, 0.12]].map(([t, y]) => from.clone().lerp(to, t).add(V(t ? -0.1 : 0, y, z + k)))), { weight: 'contour', crease: 12 })
  }
  rail(s, [V(SIDE + 0.06, UP, z1), to.clone().setZ(z1).add(V(-0.3, 0.22, 0))], 1.5)
}

/** A globe on three tilted rings, hanging in the light of the skylight. */
function orrery(s: Sketch) {
  s.at([-0.7, 5.9, -1.9], () => {
    s.line([[0, 0.42, 0], [0, HEIGHT + 0.52 - 5.9, 0]], 'edge')
    s.ball(0.42, { weight: 'contour' }, 32)
    for (const [r, x, z] of [[0.86, 0.35, 0.2], [1.24, -0.42, 0.5], [1.62, 0.16, -0.3]]) s.at([0, 0, 0], () => {
      s.lathe([[r, -0.025], [r + 0.05, 0], [r, 0.025], [r - 0.03, 0], [r, -0.025]], { weight: 'contour', open: true, sides: 72, crease: 60 })
      s.at([r + 0.01, 0, 0], () => s.ball(0.085, { weight: 'edge' }, 16))
    }, [x, r * 2, z])
  })
}

/** A round bench around a low table. */
function lounge(s: Sketch) {
  s.at([5.6, 0, 1.6], () => {
    const arc = (r: number, y: number, n = 28) => Array.from({ length: n + 1 }, (_, i) => { const a = 0.95 + (3.9 * i) / n; return V(Math.sin(a) * r, y, Math.cos(a) * r) })
    // three sections carried along the arc: foot, seat and low back
    const along = (section: [number, number][], weight: 'contour' | 'edge') => {
      const rows = section.map(([r, y]) => arc(r, y))
      s.loft(rows[0].map((_, i) => rows.map((row) => row[i])), { weight, crease: 24 })
    }
    along([[1.62, 0], [1.62, 0.12], [2.18, 0.12], [2.18, 0]], 'edge')
    along([[1.5, 0.12], [1.5, 0.42], [2.3, 0.42], [2.3, 0.12]], 'contour')
    along([[2.1, 0.42], [2.17, 0.8], [2.3, 0.8], [2.3, 0.42]], 'contour')
    s.lathe([[0.001, 0], [0.34, 0], [0.26, 0.05], [0.2, 0.34], [0.72, 0.38], [0.72, 0.43], [0.001, 0.43]], { weight: 'edge', sides: 48 })
    s.pane('ember', new THREE.RingGeometry(0.5, 0.54, 48).rotateX(-Math.PI / 2).translate(0, 0.436, 0))
  })
}

export function buildLobby() {
  const s = new Sketch()
  // the floor ends at the doorways; behind them each room has its own
  const floor = new THREE.Shape(FLOOR.map(([x, z]) => new THREE.Vector2(x, -z)))
  s.solid(new THREE.ShapeGeometry(floor).rotateX(-Math.PI / 2), { silent: true, open: true })
  joints(s, LEFT, RIGHT, BACK, FRONT, 2.6, 0.004, 'hair', FLOOR)

  // the ceiling with its long skylight
  const sky: [number, number, number, number] = [-4.4, 6.4, -8.2, 4.4]
  plate(s, LEFT, RIGHT, BACK, FRONT, HEIGHT, sky)
  const [x0, x1, z0, z1] = sky, top = HEIGHT + 0.7
  for (const [a, b] of [[V(x0, 0, z0), V(x1, 0, z0)], [V(x1, 0, z0), V(x1, 0, z1)], [V(x1, 0, z1), V(x0, 0, z1)], [V(x0, 0, z1), V(x0, 0, z0)]]) s.sheet((u, v) => a.clone().lerp(b, u).setY(HEIGHT + 0.7 * v), 4, 1, { weight: 'edge' })
  for (let i = 1; i < 6; i++) s.at([(x0 + x1) / 2, HEIGHT + 0.6, z0 + ((z1 - z0) * i) / 6], () => s.box(x1 - x0, 0.16, 0.14, { weight: 'edge' }))
  s.at([(x0 + x1) / 2, HEIGHT + 0.6, (z0 + z1) / 2], () => s.box(0.16, 0.2, z1 - z0, { weight: 'edge' }))
  s.pane('glass', new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(Math.PI / 2).translate((x0 + x1) / 2, top - 0.01, (z0 + z1) / 2))

  // left: two floors behind one front, the news room below and the office above
  s.at([0, 0, -5], () => {
    const news = moved(hatch(5.2, 3.05, 0.5), -11.5, 0), office = moved(eight(8.6, 3, 0.45), -9.9, 6.0)
    wall(s, LEFT, -4.6, 3.7, { door: news })
    s.at([-11.5, 0, 0], () => frame(s, hatch(5.2, 3.05, 0.5), 0.5))
    s.at([0, UP, 0], () => wall(s, LEFT, -4.6, HEIGHT - UP, { hole: moved(office, 0, -UP) }))
    s.at([-9.9, 6.0, 0], () => frame(s, eight(8.6, 3, 0.45), 0.5, { standing: false }))
  })
  s.at([-4.6, 0, (BACK - 5) / 2], () => wall(s, -3.5, 3.5, HEIGHT), [0, Math.PI / 2, 0])
  // the gallery runs along the front and around the corner to the stairs
  const deck = new THREE.Shape([[LEFT, EDGE], [SIDE, EDGE], [SIDE, -10.4], [-4.6, -10.4], [-4.6, -5], [LEFT, -5]].map(([x, z]) => new THREE.Vector2(x, -z)))
  s.solid(new THREE.ExtrudeGeometry(deck, { depth: 0.4, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, UP - 0.4, 0), { weight: 'contour' })
  strip(s, [LEFT + 0.3, UP - 0.22, EDGE + 0.006], [SIDE - 0.3, UP - 0.22, EDGE + 0.006], [0, 0.04, 0])
  rail(s, [V(LEFT, UP, EDGE - 0.12), V(SIDE - 0.12, UP, EDGE - 0.12), V(SIDE - 0.12, UP, -8.6)])
  s.at([SIDE - 0.55, (UP - 0.4) / 2, EDGE - 0.55], () => s.box(0.36, UP - 0.4, 0.36, { weight: 'contour' }))
  stairs(s)

  // back: wide steps up to the observatory
  const arch = eight(6, 5.4, 1.5)
  s.at([0, 0, BACK], () => wall(s, -4.6, 10.6, HEIGHT, { hole: moved(arch, 6.7, 3.6) }))
  s.at([6.7, 3.6, BACK], () => frame(s, arch, 0.6, { standing: false, wide: 0.34, out: 0.22 }))
  for (let i = 0; i < 5; i++) s.at([6.7, 0.09 + 0.18 * i, BACK + (2.9 - 0.5 * i) / 2], () => s.box(5.9 - 0.3 * i, 0.18, 2.9 - 0.5 * i, { weight: 'edge' }))

  // right: a slanted wall with the hatch of my quarters
  s.at([12.8, 0, -7.5], () => {
    const door = hatch(3, 3.3, 0.6)
    wall(s, -5.01, 5.01, HEIGHT, { door })
    frame(s, door, 0.5, { wide: 0.32, out: 0.2 })
    for (const x of [-3.4, 3.4]) s.line([[x, 0, 0.005], [x, HEIGHT, 0.005]], 'hair')
    strip(s, [-4.7, 0.2, 0.01], [-2.2, 0.2, 0.01], [0, 0.045, 0])
    strip(s, [2.2, 0.2, 0.01], [4.7, 0.2, 0.01], [0, 0.045, 0])
  }, [0, -1.116, 0])

  // the long sides
  for (const [x, turn, from] of [[RIGHT, -Math.PI / 2, -3], [LEFT, Math.PI / 2, -5]] as const) {
    const long = FRONT - from
    s.at([x, 0, (FRONT + from) / 2], () => {
      wall(s, -long / 2, long / 2, HEIGHT)
      const n = Math.round(long / 2.4)
      for (let i = 1; i < n; i++) { const q = -long / 2 + (long * i) / n; s.at([q, HEIGHT / 2, 0.14], () => s.box(0.24, HEIGHT, 0.28, { weight: 'edge' })) }
      strip(s, [-long / 2 + 0.3, 0.2, 0.01], [long / 2 - 0.3, 0.2, 0.01], [0, 0.045, 0])
    }, [0, turn, 0])
  }
  orrery(s)
  lounge(s)
  return s.build()
}
