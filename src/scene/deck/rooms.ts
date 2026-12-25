import * as THREE from 'three'
import type { Beam, Lamp } from '../lines/surfaceMaterial'

type P = [number, number, number]
/** A cone of light under a lamp: its foot is `reach` below. */
export type Cone = { at: P; top: number; foot: number; reach: number }
/** Large letters on a wall. `size` is the height of a capital, `side` where the text starts from. */
export type Sign = { text: string; at: P; turn?: number; size: number; side?: 'left' | 'middle' }

/**
 * Where each room lies. The lobby is in the middle, x to the right and z towards
 * us; every other room has its doorway at its own origin and reaches back from
 * there. Lamps and beams are measured inside their room.
 */
export type Room = {
  at: P
  turn: number
  /** the floor a visitor stands on in front of the doorway, and the size of the doorway for the mouse */
  way: P
  door: { at: P; size: [number, number] }
  /** light on the lobby floor in front of it */
  glow: { at: P; reach: number }
  /** the door back to the lobby, inside the room: the middle of its sill, and where it faces */
  exit: { at: P; turn: number }
  lamps: Lamp[]
  beam: Beam
  cones: Cone[]
}

const WARM = '#ff6a2c', RED = '#d8371c', PALE = '#f3dcc8'

export const LOBBY = {
  lamps: [
    { at: [6.7, 3.6, -9.6], reach: 15, power: 0.34, color: RED },
    { at: [-11.5, 1.6, -3], reach: 9, power: 0.3, color: WARM },
    { at: [-9.9, 6.4, -3.2], reach: 10, power: 0.24, color: WARM },
    { at: [10.8, 1.8, -6.4], reach: 9, power: 0.3, color: WARM },
    { at: [1, 7.5, 7], reach: 26, power: 0.12, color: PALE },
    { at: [5.6, 0.7, 1.6], reach: 4, power: 0.3, color: WARM },
  ] as Lamp[],
  beam: { from: [13, 21, -9], to: [0.5, 0, 0.5], angle: 42, reach: 60, power: 0.24, color: PALE } as Beam,
  signs: [
    { text: 'Upcoming', at: [6.7, 7.42, -11.98], size: 0.78 },
    { text: 'News', at: [-6.68, 1.35, -4.98], size: 0.72 },
    { text: 'All characters', at: [-9.9, 8.32, -4.98], size: 0.6 },
    { text: 'My', at: [12.78, 5.3, -7.49], turn: -1.116, size: 0.66 },
    { text: 'characters', at: [12.78, 4.32, -7.49], turn: -1.116, size: 0.66 },
  ] as Sign[],
}

/** In the order of SPOTS. */
export const ROOMS: Room[] = [
  { // the observatory
    at: [6.7, 0.9, -12], turn: 0,
    way: [6.7, 3.2, -9], door: { at: [6.7, 3.9, -11.4], size: [6.6, 6.2] }, glow: { at: [6.7, 0.02, -7.6], reach: 5 },
    exit: { at: [7.35, 0, -8.71], turn: -1.342 },
    lamps: [
      { at: [0, 3, -17], reach: 17, power: 0.3, color: RED },
      { at: [0.5, 0.5, -9.6], reach: 6, power: 0.24, color: WARM },
      { at: [-4.5, 5, -2], reach: 14, power: 0.2, color: PALE },
      { at: [5.75, 1.4, -8.1], reach: 5, power: 0.28, color: WARM },
    ],
    beam: { from: [7.5, 12, -25], to: [0.4, 0, -7.5], angle: 46, reach: 60, power: 0.32, color: PALE },
    cones: [],
  },
  { // the news room
    at: [-11.5, 0, -5], turn: 0,
    way: [-11.5, 1.75, -2.6], door: { at: [-9.9, 1.6, -4.7], size: [10, 3.5] }, glow: { at: [-11.5, 0.02, -2.6], reach: 4 },
    exit: { at: [-0.5, 0, -9], turn: 0 },
    lamps: [
      { at: [-3.4, 3.1, -5.8], reach: 6, power: 0.24, color: PALE },
      { at: [2.5, 3.1, -5.8], reach: 6, power: 0.24, color: PALE },
      { at: [-0.5, 0.3, -8.4], reach: 7, power: 0.2, color: WARM },
      { at: [-0.5, 1.4, -7.4], reach: 4.6, power: 0.24, color: WARM },
      { at: [-0.5, 2.6, -1], reach: 11, power: 0.14, color: PALE },
    ],
    beam: { from: [-6.6, 3.4, -1.2], to: [1.2, 0.4, -8], angle: 78, reach: 24, power: 0.16, color: PALE },
    cones: [],
  },
  { // the office
    at: [-9.9, 4.1, -5], turn: 0,
    way: [-9.9, 6.1, -2], door: { at: [-9.9, 6.6, -4.6], size: [10, 4.6] }, glow: { at: [-9.9, 0.02, -1], reach: 0.01 },
    exit: { at: [2.85, 0, -9.4], turn: 0 },
    lamps: [
      { at: [-2.3, 2.6, -7], reach: 9, power: 0.3, color: PALE },
      { at: [-5.6, 1.4, -4.6], reach: 5, power: 0.2, color: WARM },
      { at: [2.85, 1.4, -7.8], reach: 5, power: 0.26, color: WARM },
      { at: [-1.4, 0.3, -8.6], reach: 5, power: 0.22, color: RED },
    ],
    beam: { from: [-1.4, 4.1, -8.9], to: [-1.4, 0, -4.2], angle: 92, reach: 22, power: 0.2, color: PALE },
    cones: [],
  },
  { // my quarters
    at: [12.8, 0, -7.5], turn: -1.116,
    way: [10.4, 1.7, -6.3], door: { at: [12.6, 2.6, -7.4], size: [7.6, 5.2] }, glow: { at: [10.6, 0.02, -6.4], reach: 3.4 },
    exit: { at: [-4.65, 0, -7], turn: 0 },
    lamps: [
      { at: [5.3, 2.1, -5.8], reach: 6.5, power: 0.3, color: WARM },
      { at: [2.3, 0.2, -5.4], reach: 4, power: 0.26, color: WARM },
      { at: [-4.65, 1.4, -5.6], reach: 5, power: 0.24, color: WARM },
      { at: [-1.75, 2, -5.6], reach: 6, power: 0.14, color: RED },
      { at: [0, 3, -1], reach: 11, power: 0.16, color: PALE },
    ],
    beam: { from: [-4.6, 6.4, -13.3], to: [-0.45, 0, -4.2], angle: 40, reach: 40, power: 0.42, color: PALE },
    cones: [{ at: [5.3, 2.28, -5.9], top: 0.26, foot: 0.8, reach: 1.5 }],
  },
]

/** The place of a room as a matrix. */
export const placed = (r: Room) => new THREE.Matrix4().compose(new THREE.Vector3(...r.at), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, r.turn, 0)), new THREE.Vector3(1, 1, 1))
