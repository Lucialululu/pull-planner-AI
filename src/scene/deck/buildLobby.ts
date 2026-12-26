import * as THREE from 'three'
import { Sketch } from '../lines/Sketch'
import { dome } from './dome'
import { arcBand, archway, bentWall, dense, frame, inside, moved, outlineAt, pill, rolled, slab, strip, wall, type Flat } from './parts'
import { DRUM, GATES, THICK } from './rooms'

const HEIGHT = 10
const FRONT = 20, LEFT = -15, RIGHT = 15, BACK = -12
/** The gallery in front of the office: its floor, and how far it reaches at the lift. */
const UP = 4.1, EDGE = -2.8
/** The round lift where the gallery ends: its middle, the shaft, and the balcony around it. */
const LIFT = { x: -3.55, z: -4.3, r: 1.05, out: EDGE + 4.3 }
/** The opening under the dome: its middle and its outline, a soft uneven oval. */
const EYE = { x: 3.7, z: -2.1 }
const rim = (a: number) => {
  const c = Math.cos(a) / 8.3, n = Math.sin(a) / 8.7
  return (1 / Math.hypot(c, n)) * (1 + 0.035 * Math.sin(3 * a + 0.6))
}
/** The desk in the middle of the hall. */
const DESK = { x: 0.26, z: -0.5 }

/** The round front of the news room, from the left side of the hall to the corner behind the lift. */
const ARC = { from: Math.asin((LEFT - DRUM.x) / DRUM.r), to: Math.PI / 2 }
const drum = (from: number, to: number, r: number, n = 40): Flat => Array.from({ length: n + 1 }, (_, i) => { const a = from + ((to - from) * i) / n; return [DRUM.x + Math.sin(a) * r, DRUM.z + Math.cos(a) * r] })

/** The hall from above. */
const FLOOR: Flat = [[LEFT, FRONT], ...drum(ARC.from, ARC.to, DRUM.r), [-4.6, BACK], [10.6, BACK], [RIGHT, -3], [RIGHT, FRONT]]

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)

/** A band that follows a path seen from above, with light along its foot. Only its outline is drawn. */
function ribbon(s: Sketch, path: [number, number][], y0: number, y1: number, thick: number, loop = false) {
  const last = path.length - 1
  const side = path.map(([x, z], i) => {
    const [ax, az] = path[i ? i - 1 : loop ? last : 0], [bx, bz] = path[i < last ? i + 1 : loop ? 0 : last], l = Math.hypot(bx - ax, bz - az)
    return { x, z, nx: -(bz - az) / l, nz: (bx - ax) / l }
  })
  // `by` is how far behind its face
  const row = (by: number, y: number) => side.map((q) => V(q.x - q.nx * by, y, q.z - q.nz * by))
  const rows = [row(0, y0), row(0, y1), row(thick, y1), row(thick, y0)]
  if (loop) s.loft(rows[0].map((_, i) => rows.map((r) => r[i])), { weight: 'contour', crease: 180, loop })
  else {
    // what stands behind it has a floor of its own, so its face and its top are enough
    const skin: number[] = []
    for (let k = 0; k < 2; k++) for (let i = 0; i < last; i++) for (const q of [rows[k][i], rows[k][i + 1], rows[k + 1][i + 1], rows[k][i], rows[k + 1][i + 1], rows[k + 1][i]]) skin.push(q.x, q.y, q.z)
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(skin, 3))
    s.solid(g, { weight: 'contour', crease: 180, open: true })
  }
  const a = row(-0.008, y0 + 0.14), b = row(-0.008, y0 + 0.19)
  for (let i = 0; i < last + (loop ? 1 : 0); i++) { const j = (i + 1) % path.length; s.sheet((u, v) => a[i].clone().lerp(a[j], u).lerp(b[i].clone().lerp(b[j], u), v), 1, 1, 'ember') }
}

/** The gallery follows the round front of the news room, then swings back and around the lift. */
function gallery(s: Sketch) {
  const { x, z, r, out } = LIFT, low = UP - 0.4
  const ring = (a: number): [number, number] => [x + Math.sin(a) * out, z + Math.cos(a) * out]
  const sweep = new THREE.CatmullRomCurve3([...drum(-0.65, 0.78, DRUM.r + 1.3, 8), [-4.85, -1.5], [-4.5, -2.55], ring(-0.35)].map(([a, c]) => V(a, 0, c)), false, 'centripetal').getSpacedPoints(70)
  const n = 40, turn = Math.PI * 1.22 + 0.35
  const path: [number, number][] = [...sweep.slice(0, -1).map((q): [number, number] => [q.x, q.z]), ...Array.from({ length: n + 1 }, (_, i) => ring(-0.35 + (turn * i) / n))]
  ribbon(s, path, low, UP + 0.24, 0.24)
  // its floor; from below one sees the underside
  const floor = new THREE.Shape([...path, [-4.6, -5], [LEFT, -5]].map(([a, c]) => new THREE.Vector2(a, -c)))
  s.solid(new THREE.ExtrudeGeometry(floor, { depth: 0.36, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, low + 0.02, 0), { silent: true })
  s.at([x, 0, z], () => {
    s.drum(r, r, low + 0.2, { weight: 'contour', sides: 72, hollow: true })
    // its door on the floor of the hall, with light between the two leaves
    const on = (q: number, y: number) => V(Math.sin(q / r) * (r + 0.006), y, Math.cos(q / r) * (r + 0.006))
    s.line(archway(1.16, 2.5, 0.58).flatMap(([q, y], i, p) => { const [c, d] = p[Math.max(0, i - 1)]; return [on((q + c) / 2, (y + d) / 2), on(q, y)] }), 'detail')
    s.sheet((u, v) => on((u - 0.5) * 0.035, 0.2 + v * 2), 1, 4, 'ember')
  }, [0, 0.1, 0])
}

/** The round wall of the news room with its doorway, and light along its foot and under the gallery. */
function newsFront(s: Sketch) {
  const { at, turn, shape } = GATES.news, r = DRUM.r
  s.at(at, () => rolled(s, r, () => {
    const x0 = (ARC.from - turn) * r, x1 = (ARC.to - turn) * r, half = shape[shape.length - 1][0]
    bentWall(s, x0, x1, 3.76, shape)
    frame(s, dense(shape), 0.5, { wide: 0.3, out: 0.2 })
    // the sill reaches the floor of the room
    s.sheet((u, v) => V((u - 0.5) * 2 * half, 0.002, -(THICK + 0.02) * (1 - v)), 24, 1, { silent: true })
    for (const [a, b, y] of [[x0, -half - 0.6, 0.2], [half + 0.6, x1, 0.2]]) s.sheet((u, v) => V(a + (b - a) * u, y + 0.045 * v, 0.012), 24, 1, 'ember')
  }), [0, turn, 0])
}

/** A globe inside three hoops, floating under the dome. One hoop carries light. */
function orrery(s: Sketch) {
  s.at([0.1, 7.5, -2.4], () => {
    s.ball(0.55, { weight: 'contour' }, 48)
    for (const [i, [r, x, z]] of [[1.05, 1.15, 0.5], [1.5, 0.22, -0.34], [1.95, 1.0, -0.5]].entries()) s.at([0, 0, 0], () => {
      s.lathe([[r - 0.05, -0.09], [r + 0.05, -0.09], [r + 0.05, 0.09], [r - 0.05, 0.09], [r - 0.05, -0.09]], { weight: 'contour', open: true, sides: 128, crease: 60 })
      if (i === 1) s.pane('ember', new THREE.CylinderGeometry(r + 0.054, r + 0.054, 0.05, 128, 1, true))
    }, [x, 0, z])
  })
}

/** The round desk in the middle of the hall. */
function desk(s: Sketch) {
  s.at([DESK.x, 0, DESK.z], () => {
    s.lathe([[1.5, 0], [1.24, 0.8], [1.24, 0.82]], { weight: 'contour', open: true, sides: 96 })
    s.lathe([[1.24, 0.82], [1.72, 0.86], [1.72, 0.98], [1.2, 0.98], [1.2, 0.86]], { weight: 'contour', open: true, sides: 96, crease: 40 })
    s.solid(new THREE.CircleGeometry(1.2, 64).rotateX(-Math.PI / 2).translate(0, 0.88, 0), { silent: true })
    s.pane('ember', new THREE.CylinderGeometry(1.728, 1.728, 0.045, 96, 1, true).translate(0, 0.92, 0))
    // its parts: two seams on the side that is seen from the entrance
    for (const a of [-0.62, 0.62]) s.line([[Math.sin(a) * 1.504, 0, Math.cos(a) * 1.504], [Math.sin(a) * 1.244, 0.8, Math.cos(a) * 1.244]], 'detail')
  }, [0, 0, 0], [0.9, 1, 0.9])
}

/** A tall window onto the cosmos, flat in a wall. */
function window_(s: Sketch, x: number, w: number) {
  const shape = pill(w, 1.1, 7.6)
  s.at([x, 0, 0], () => {
    s.pane('glass', new THREE.ShapeGeometry(new THREE.Shape(shape.map(([a, b]) => new THREE.Vector2(a, b)))).translate(0, 0, 0.012))
    outlineAt(s, shape, 0.02, 'edge')
  })
}

/** A round bench with round ends, about a low table. */
function lounge(s: Sketch) {
  s.at([6.9, 0, 2.3], () => {
    slab(s, arcBand(1.7, 2.1, 1.15, 4.65), 0, 0.14)
    slab(s, arcBand(1.46, 2.34, 0.95, 4.85), 0.14, 0.44, 'contour')
    slab(s, arcBand(2.08, 2.34, 1.11, 4.69), 0.44, 0.84, 'contour')
    s.drum(0.6, 0.6, 0.4, { weight: 'contour', sides: 64 })
    s.pane('ember', new THREE.RingGeometry(0.44, 0.48, 64).rotateX(-Math.PI / 2).translate(0, 0.406, 0))
  })
}

export function buildLobby() {
  const s = new Sketch()
  // the floor ends at the doorways; behind them each room has its own
  const floor = new THREE.Shape(FLOOR.map(([x, z]) => new THREE.Vector2(x, -z)))
  s.solid(new THREE.ShapeGeometry(floor).rotateX(-Math.PI / 2), { silent: true, open: true })
  // wide rings in the floor, about the desk
  for (const r of [3, 5.6, 8.6, 12]) {
    let run: THREE.Vector3[] = []
    for (let i = 0; i <= 180; i++) {
      const a = (i / 180) * Math.PI * 2, q = V(DESK.x + Math.sin(a) * r, 0.004, DESK.z + Math.cos(a) * r)
      if (inside(FLOOR, q.x, q.z)) run.push(q)
      else { if (run.length > 1) s.line(run, 'hair'); run = [] }
    }
    if (run.length > 1) s.line(run, 'hair')
  }
  desk(s)

  // the ceiling opens under a dome of glass; a band runs around the opening
  const ring = (by: number): Flat => Array.from({ length: 144 }, (_, i) => { const a = (i / 144) * Math.PI * 2, r = rim(a) + by; return [Math.cos(a) * r, Math.sin(a) * r] })
  const ceiling = new THREE.Shape([[LEFT, FRONT], [RIGHT, FRONT], [RIGHT, BACK], [LEFT, BACK]].map(([x, z]) => new THREE.Vector2(x, -z)))
  ceiling.holes.push(new THREE.Path(ring(0.1).map(([x, z]) => new THREE.Vector2(EYE.x + x, -(EYE.z + z)))))
  s.solid(new THREE.ShapeGeometry(ceiling).rotateX(-Math.PI / 2).translate(0, HEIGHT, 0), { silent: true, open: true })
  s.at([EYE.x, 0, EYE.z], () => {
    ribbon(s, ring(0), HEIGHT - 1.05, HEIGHT + 0.6, 0.24, true)
    // where the band meets the ceiling
    s.line(ring(0.25).map(([x, z]) => V(x, HEIGHT - 0.01, z)), 'edge', true)
    s.at([0, HEIGHT + 0.58, 0], () => dome(s, (a) => rim(a) + 0.1, 6.4, 30, 0.02))
  })

  // left: the news room comes out into the hall as a drum, the office stands back above it
  newsFront(s)
  s.at([0, 0, -5], () => {
    const { office } = GATES
    s.at([0, UP, 0], () => wall(s, LEFT, -4.6, HEIGHT - UP, { door: moved(office.shape, office.at[0], 0) }))
    s.at([office.at[0], UP, 0], () => frame(s, office.shape, 0.5))
  })
  s.at([-4.6, 0, (BACK - 5) / 2], () => wall(s, -3.5, 3.5, HEIGHT), [0, Math.PI / 2, 0])
  gallery(s)

  // back: three round steps up to the observatory
  const arch = GATES.upcoming.shape
  s.at([0, 0, BACK], () => wall(s, -4.6, 10.6, HEIGHT, { hole: moved(arch, 6.7, 0.9) }))
  s.at([6.7, 0.9, BACK], () => frame(s, arch, 0.6, { standing: false, wide: 0.34, out: 0.22 }))
  for (const [i, r] of [3.4, 2.75, 2.1].entries()) s.solid(new THREE.CylinderGeometry(r, r, 0.3, 64, 1, false, -Math.PI / 2, Math.PI).translate(6.7, 0.15 + 0.3 * i, BACK), { weight: 'edge' })

  // right: a slanted wall with the hatch of my quarters
  s.at([12.8, 0, -7.5], () => {
    const door = GATES.quarters.shape
    wall(s, -5.01, 5.01, HEIGHT, { door })
    frame(s, door, 0.5, { wide: 0.32, out: 0.2 })
    strip(s, [-4.7, 0.2, 0.01], [-2.2, 0.2, 0.01], [0, 0.045, 0])
    strip(s, [2.2, 0.2, 0.01], [4.7, 0.2, 0.01], [0, 0.045, 0])
  }, [0, -1.116, 0])

  // the long sides
  for (const [x, turn, from] of [[RIGHT, -Math.PI / 2, -3], [LEFT, Math.PI / 2, -5]] as const) {
    const long = FRONT - from
    s.at([x, 0, (FRONT + from) / 2], () => {
      if (x > 0) wall(s, -long / 2, long / 2, HEIGHT)
      else {
        // where the news room lies behind it, it begins above the gallery
        const end = long / 2, low = end - 3.8
        s.solid(new THREE.ShapeGeometry(new THREE.Shape([[-end, 0], [low, 0], [low, 3.8], [end, 3.8], [end, HEIGHT], [-end, HEIGHT]].map(([a, b]) => new THREE.Vector2(a, b)))), { silent: true, open: true })
        s.line([[low, 0, 0], [-end, 0, 0], [-end, HEIGHT, 0], [end, HEIGHT, 0]], 'edge')
      }
      const n = Math.round(long / 2.4)
      for (let i = 1; i < n; i++) { const q = -long / 2 + (long * i) / n; s.at([q, HEIGHT / 2, 0.14], () => s.box(0.24, HEIGHT, 0.28, { weight: 'edge' })) }
      // tall windows between the pillars; from the rooms they are what lies beyond the doorway
      for (let i = x > 0 ? 1 : 0; i < (x > 0 ? n : n - 1); i++) window_(s, -long / 2 + (long * (i + 0.5)) / n, long / n - 1.1)
      strip(s, [-long / 2 + 0.3, 0.2, 0.01], [long / 2 - (x > 0 ? 0.3 : 4.5), 0.2, 0.01], [0, 0.045, 0])
    }, [0, turn, 0])
  }
  // the front, seen only from the rooms
  s.at([0, 0, FRONT], () => {
    wall(s, -RIGHT, -LEFT, HEIGHT)
    for (let i = 0; i < 8; i++) window_(s, LEFT + 30 * ((i + 0.5) / 8), 2.6)
  }, [0, Math.PI, 0])
  orrery(s)
  lounge(s)
  return s.build()
}
