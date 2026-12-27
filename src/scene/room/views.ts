import * as THREE from 'three'
import { heroEnd, NAV, type SpotId } from '../../state/spots'
import { config } from '../scene.config'
import { HATCH } from './cockpit'
import { makePose, makeTrack, type Pose } from './track'

/** Where the middle of the telescope room lies. The camera comes up right in front of it. */
export const DOME = new THREE.Vector3(0, 5.3, -9.3)
const { degToRad, radToDeg, smoothstep } = THREE.MathUtils

const target = new THREE.Vector3()
/** The camera for a view, in a window of w by h CSS pixels. */
export function setPose(pose: Pose, spot: SpotId | null, w: number, h: number) {
  const c = config[spot ?? 'home']
  pose.p.set(c.x, c.y, c.z)
  target.set(c.targetX, c.targetY, c.targetZ).sub(pose.p)
  pose.yaw = Math.atan2(-target.x, -target.z)
  pose.pitch = Math.atan2(target.y, Math.hypot(target.x, target.z))
  pose.end = heroEnd(w, h)
  // a picture narrower than the one it was composed for sees a wider angle, up to a point
  const wide = Math.max(1, c.aspect / (w / (pose.end - NAV)))
  pose.fov = Math.min(84, radToDeg(2 * Math.atan(Math.tan(degToRad(c.fov / 2)) * wide)))
  pose.up = c.up
  pose.drift = c.drift
}

type Zone = 'cabin' | 'space' | 'dome'
const zoneOf = ({ y, z }: THREE.Vector3): Zone => (z < -5 ? 'space' : y > HATCH.y + 0.6 ? 'dome' : 'cabin')
const stop = (like: Pose, x: number, y: number, z: number, yaw: number, pitch: number, fov: number): Pose => ({ ...makePose(), p: new THREE.Vector3(x, y, z), yaw, pitch, fov, end: like.end, drift: 0 })
/** The two ways out of the control room, from inside to outside. */
const ways = {
  cabin: () => [],
  // through the front window, a little to the side of the planet
  space: (like: Pose) => { const s = Math.sign(like.p.x); return [stop(like, s * 0.5, 2.1, -3.4, -s * 0.12, 0.06, 52)] },
  // looking straight up into the light, then rising
  dome: (like: Pose) => [stop(like, 0, 2.5, HATCH.z, 0, 1.42, 62), stop(like, 0, DOME.y + 0.1, HATCH.z, 0, 1.42, 58)],
}
/** The way from where the camera is to a view: back into the control room first, if need be, and out of it again. */
export function trackTo(from: Pose, goal: Pose) {
  const a = zoneOf(from.p), b = zoneOf(goal.p)
  if (a === b) return makeTrack([from, goal])
  return makeTrack([from, ...ways[a](from).reverse(), ...ways[b](goal), goal])
}

/** 0 in the control room, 1 in the telescope room; in the shaft between them one picture turns into the other. */
export const between = (p: THREE.Vector3) => (p.z < -5 ? 0 : smoothstep(p.y, HATCH.y + 0.5, HATCH.y + HATCH.shaft - 0.1))
