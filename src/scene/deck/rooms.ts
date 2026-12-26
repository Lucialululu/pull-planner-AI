import * as THREE from 'three'
import { archway, moon, type Flat } from './parts'
import type { Lamp } from '../lines/surfaceMaterial'
import type { Beam } from '../retro/retroMaterial'

type P = [number, number, number]
/** A cone of light under a lamp: its foot is `reach` below. */
export type Cone = { at: P; top: number; foot: number; reach: number; /** shines upwards */ up?: boolean }
/** Large letters on a wall. `size` is the height of a capital, `side` where the text starts from, `roll` the radius of a round wall. */
export type Sign = { text: string; at: P; turn?: number; size: number; side?: 'left' | 'middle'; roll?: number }

/**
 * The rooms lie around the lobby like in a real building, and each has one door:
 * its doorway in a wall of the lobby is also the way out. `at` and `turn` say
 * where a room lies; lamps and beams are measured inside the room.
 */
export type Room = {
  gate: Gate
  at: P
  turn: number
  /** the camera's way through the doorway, in the lobby and just inside; it looks into the room all the while */
  out: P
  in: P
  /** the doorway for the mouse, and the light on the lobby floor in front of it */
  door: { at: P; size: [number, number] }
  glow: { at: P; reach: number }
  /** the same doorway seen from inside: the middle of its sill, where it faces, and its size for the mouse */
  exit: { at: P; turn: number; size: [number, number] }
  /** how bright its shadows are, 1 if left out */
  ambient?: number
  lamps: Lamp[]
  beam: Beam
  cones: Cone[]
}

/** The front of the news room is part of a cylinder that comes out into the hall, under the gallery: its middle and radius. */
export const DRUM = { x: -10.6, z: -5, r: 6 }
/** A place on that wall; `a` is the angle from the way to the entrance, to the right. */
const onDrum = (a: number, y: number, by = 0): P => [DRUM.x + Math.sin(a) * (DRUM.r + by), y, DRUM.z + Math.cos(a) * (DRUM.r + by)]
const NEWS = 0.36, NEWS_SIGN = 1.015

/** The round desk in the middle of the hall. */
export const DESK = { x: 0.26, z: -0.5 }

const WARM = '#ff6a2c', RED = '#d8371c', PALE = '#f3dcc8', GLOW = '#58c4b6'

export const LOBBY = {
  lamps: [
    { at: [6.7, 3.6, -9.2], reach: 13, power: 0.95, color: RED },
    { at: [-7.6, 1.6, 3.2], reach: 9, power: 0.95, color: WARM },
    { at: [-9.9, 6.6, -3], reach: 10, power: 0.7, color: WARM },
    { at: [10.8, 2, -6], reach: 8, power: 0.85, color: WARM },
    { at: [1, 8, 8], reach: 30, power: 0.42, color: PALE },
    { at: [DESK.x, 2.1, DESK.z], reach: 5.5, power: 0.8, color: WARM },
    { at: [0.4, 2.2, -10.4], reach: 6, power: 0.75, color: WARM },
    { at: [10.3, 2.7, 3.2], reach: 6.5, power: 0.8, color: '#ffb070' },
    { at: [-3.4, 3.1, -1.4], reach: 5, power: 0.4, color: WARM },
  ] as Lamp[],
  beam: { from: [16, 60, -19], to: [1, 0, 2], angle: 24, reach: 84, near: 40, power: 1.7, color: PALE } as Beam,
  cones: [
    { at: [DESK.x, 0.95, DESK.z], top: 0.35, foot: 0.95, reach: 1.7, up: true },
    { at: [10.35, 2.62, 3.2], top: 0.2, foot: 0.95, reach: 2.4 },
  ] as Cone[],
  signs: [
    { text: 'Upcoming', at: [6.7, 7.42, -11.98], size: 0.78 },
    { text: 'News', at: onDrum(NEWS_SIGN, 1.35, 0.02), turn: NEWS_SIGN, size: 0.57, roll: DRUM.r },
    { text: 'All characters', at: [-9.9, 8.32, -4.98], size: 0.6 },
    { text: 'My', at: [12.78, 5.3, -7.49], turn: -1.116, size: 0.66 },
    { text: 'characters', at: [12.78, 4.32, -7.49], turn: -1.116, size: 0.66 },
  ] as Sign[],
}

/** A doorway: the middle of its sill in the lobby, where it faces, and its outline. */
export type Gate = { at: P; turn: number; shape: Flat; roll?: number }
export const GATES: Record<'upcoming' | 'news' | 'office' | 'quarters', Gate> = {
  upcoming: { at: [6.7, 0.9, -12], turn: 0, shape: moon(2.9, 5.4, 13) },
  news: { at: onDrum(NEWS, 0), turn: NEWS, shape: archway(3.9, 3, 1.1, 3), roll: DRUM.r },
  office: { at: [-9.9, 4.1, -5], turn: 0, shape: archway(8.2, 3.3, 1.1, 3) },
  quarters: { at: [12.8, 0, -7.5], turn: -1.116, shape: archway(3, 3.3, 1.5, 4) },
}
/** The walls between the lobby and the rooms. */
export const THICK = 0.52
/** Three of the rooms have their doorway in the left wall: how far left that wall is, and how far in the doorway. */
export const LEFT_DOOR = { news: { x: -6, z: -5.2 }, office: { x: -5.5, z: -4.6 }, quarters: { x: -4.2, z: -4.4 } }

/** Turns a room so that the doorway in its left wall meets the one in the lobby. */
function beside(name: keyof typeof LEFT_DOOR) {
  const { at, turn } = GATES[name], x = LEFT_DOOR[name].x - THICK, z = LEFT_DOOR[name].z
  const a = turn + Math.PI / 2, c = Math.cos(a), s = Math.sin(a)
  return { gate: GATES[name], turn: a, at: [at[0] - x * c - z * s, at[1], at[2] + x * s - z * c] as P }
}
/** That doorway from inside. */
function leftExit(name: keyof typeof LEFT_DOOR, wide: number, high: number) {
  const { x, z } = LEFT_DOOR[name]
  return { at: [x, 0, z] as P, turn: Math.PI / 2, size: [wide, high] as [number, number] }
}
/** In the order of SPOTS. */
export const ROOMS: Room[] = [
  { // the observatory: its doorway lies behind whoever enters
    gate: GATES.upcoming, at: GATES.upcoming.at, turn: 0,
    out: [6.7, 3.5, -8.4], in: [6.1, 3.1, -17.4],
    door: { at: [6.7, 3.9, -11.4], size: [6.6, 6.2] }, glow: { at: [6.7, 0.02, -7.6], reach: 5 },
    exit: { at: [0, 0, -4.5], turn: Math.PI, size: [7, 6.6] },
    lamps: [
      { at: [0, 3, -17], reach: 17, power: 0.81, color: RED },
      { at: [1.6, 0.5, -10.6], reach: 6, power: 0.65, color: WARM },
      { at: [-4.5, 5, -12], reach: 14, power: 0.54, color: PALE },
      { at: [0, 1.6, -6.4], reach: 6, power: 0.7, color: WARM },
    ],
    beam: { from: [7.5, 12, -25], to: [0.4, 0, -7.5], angle: 46, reach: 60, power: 0.86, color: PALE },
    cones: [],
  },
  { // the news room
    ...beside('news'),
    out: onDrum(NEWS, 1.9, 3.4), in: onDrum(NEWS, 1.8, -2.4),
    door: { at: [-8.1, 1.75, 0.9], size: [8, 3.5] }, glow: { at: onDrum(NEWS, 0.02, 2.4), reach: 4 },
    exit: leftExit('news', 3.5, 3),
    lamps: [
      { at: [-3.2, 3.3, -5.6], reach: 6, power: 0.65, color: PALE },
      { at: [1.7, 3.3, -5.6], reach: 6, power: 0.65, color: PALE },
      { at: [-4.6, 0.6, -5.2], reach: 6, power: 0.7, color: WARM },
      { at: [5, 1, -7], reach: 8, power: 0.59, color: WARM },
      { at: [0, 2.6, -1], reach: 11, power: 0.38, color: PALE },
    ],
    beam: { from: [5.4, 3.4, -0.6], to: [-1.2, 0.4, -8.4], angle: 78, reach: 24, power: 0.43, color: PALE },
    cones: [],
  },
  { // the office
    ...beside('office'),
    out: [-9.4, 6.1, -1.4], in: [-8.6, 5.95, -6.8],
    door: { at: [-9.9, 6.6, -4.6], size: [10, 4.6] }, glow: { at: [-9.9, 0.02, -1], reach: 0.01 },
    exit: leftExit('office', 8.2, 3.3),
    // the screens light this room; what is left of the warm light comes in through the windows
    ambient: 0.85,
    lamps: [
      { at: [-0.1, 2.6, -7.2], reach: 10, power: 1.5, color: GLOW },
      { at: [-0.4, 2.7, -4], reach: 6.5, power: 1.25, color: GLOW },
      { at: [-4.4, 1, -4.6], reach: 6, power: 0.7, color: WARM },
      { at: [6.3, 2.2, -8.4], reach: 6, power: 0.9, color: WARM },
      { at: [3.4, 3.3, -4.9], reach: 5, power: 0.8, color: '#ffb070' },
      { at: [4.6, 2.3, -3.6], reach: 6, power: 0.5, color: GLOW },
    ],
    beam: { from: [15, 6, -11], to: [1.5, 0.5, -4.6], angle: 28, reach: 40, power: 1, color: '#ff8f5c' },
    cones: [],
  },
  { // my quarters
    ...beside('quarters'),
    out: [9.9, 1.9, -6.1], in: [14.3, 1.8, -8.2],
    door: { at: [12.6, 2.6, -7.4], size: [7.6, 5.2] }, glow: { at: [10.6, 0.02, -6.4], reach: 3.4 },
    exit: leftExit('quarters', 3, 3.3),
    lamps: [
      { at: [4.9, 2.1, -6.3], reach: 6.5, power: 0.81, color: WARM },
      { at: [1.6, 0.2, -7.4], reach: 4, power: 0.7, color: WARM },
      { at: [-3, 0.8, -4.4], reach: 5.5, power: 0.7, color: WARM },
      { at: [-2.4, 2, -7.4], reach: 6, power: 0.43, color: RED },
      { at: [0, 3, -1], reach: 12, power: 0.49, color: PALE },
    ],
    beam: { from: [-5.2, 6.4, -15.3], to: [-0.9, 0, -5.8], angle: 40, reach: 40, power: 1.13, color: PALE },
    cones: [{ at: [4.9, 2.28, -6.4], top: 0.17, foot: 0.62, reach: 1.5 }],
  },
]

/** Which room a point of the building lies in; 0 is the lobby. */
export function roomAt({ x, y, z }: THREE.Vector3) {
  if (z < -12 && Math.abs(x - 6.7) < 9 && Math.hypot(x - 6.7, z + 21.6) < 9.8) return 1
  if (z < -5 && x < -4.6 && y > 4.1) return 3
  if (y < 3.8 && x < -4.6 && (z < -5 || Math.hypot(x - DRUM.x, z - DRUM.z) < DRUM.r)) return 2
  const { at, turn } = GATES.quarters
  return (x - at[0]) * Math.sin(turn) + (z - at[2]) * Math.cos(turn) < 0 && x > 9 ? 4 : 0
}

/** The place of a room as a matrix. */
export const placed = (r: Room) => new THREE.Matrix4().compose(new THREE.Vector3(...r.at), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, r.turn, 0)), new THREE.Vector3(1, 1, 1))
