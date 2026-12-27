import * as THREE from 'three'

/** Where the camera stands and how it looks. It never leans, so two angles are enough. `up` moves the picture down in its frame, to see more of what is above without tilting. */
export type Pose = { p: THREE.Vector3; yaw: number; pitch: number; fov: number; up: number; drift: number; end: number }
export const makePose = (): Pose => ({ p: new THREE.Vector3(), yaw: 0, pitch: 0, fov: 40, up: 0, drift: 0, end: 1 })
const NUMBERS = ['yaw', 'pitch', 'fov', 'up', 'drift', 'end'] as const
export function copyPose(a: Pose, out: Pose) {
  out.p.copy(a.p)
  for (const k of NUMBERS) out[k] = a[k]
}

/** Metres that turning by one radian counts for: the more, the longer the camera takes to turn. */
const TURN = 3

/** A smooth curve through values at rising places that never swings past them. */
function through(x: number[], y: number[]) {
  const n = x.length
  const d = Array.from({ length: n - 1 }, (_, i) => (y[i + 1] - y[i]) / (x[i + 1] - x[i]))
  const m = y.map((_, i) => {
    if (i === 0 || i === n - 1) return d[i === 0 ? 0 : n - 2]
    if (d[i - 1] * d[i] <= 0) return 0
    const a = x[i] - x[i - 1], b = x[i + 1] - x[i]
    return (3 * (a + b)) / ((2 * b + a) / d[i - 1] + (b + 2 * a) / d[i])
  })
  // the ends may not be steeper than three times the way to the next value
  return (at: number) => {
    let i = 0
    while (i < n - 2 && at > x[i + 1]) i++
    const h = x[i + 1] - x[i], t = Math.min(1, Math.max(0, (at - x[i]) / h)), t2 = t * t, t3 = t2 * t
    return (2 * t3 - 3 * t2 + 1) * y[i] + (t3 - 2 * t2 + t) * h * m[i] + (3 * t2 - 2 * t3) * y[i + 1] + (t3 - t2) * h * m[i + 1]
  }
}

/** One movement of the camera through all the poses given. Turning and walking are spread evenly over it. */
export function makeTrack(poses: Pose[]) {
  // two poses on the same spot would make a corner
  const keys = poses.filter((k, i) => i === 0 || i === poses.length - 1 || (k.p.distanceTo(poses[0].p) > 0.4 && k.p.distanceTo(poses[poses.length - 1].p) > 0.4))
  const n = keys.length - 1
  const curve = new THREE.CatmullRomCurve3(keys.map((k) => k.p.clone()), false, 'centripetal')
  const each = 80
  curve.arcLengthDivisions = n * each
  const lengths = curve.getLengths(), total = lengths[lengths.length - 1] || 1
  const cost = [0]
  for (let i = 1; i <= n; i++) cost.push(cost[i - 1] + lengths[i * each] - lengths[(i - 1) * each] + TURN * Math.hypot(keys[i].yaw - keys[i - 1].yaw, keys[i].pitch - keys[i - 1].pitch) + 1e-3)
  const at = cost.map((c) => c / cost[n])
  const way = through(at, keys.map((_, i) => lengths[i * each] / total))
  const values = NUMBERS.map((k) => through(at, keys.map((key) => key[k])))
  return (t: number, out: Pose) => {
    curve.getPointAt(Math.min(1, Math.max(0, way(t))), out.p)
    NUMBERS.forEach((k, i) => void (out[k] = values[i](t)))
  }
}
