import type * as THREE from 'three'
import type { PlaceName } from '../state/stage'

export type Frame = {
  time: number
  dt: number
  /** eased mouse, -1..1; zero with reduced motion */
  mx: number
  my: number
  size: THREE.Vector2 // drawing buffer
  dpr: number
  /** 0..1, how awake the ship is */
  awake: number
  /** 0..1, lines drawing themselves in */
  reveal: number
  /** where the camera stands along the rooms */
  stop: number
}

/** A place the camera can be. Each one sets up its own view and materials before it is drawn. */
export type Place = { group: THREE.Group; prepare: (camera: THREE.PerspectiveCamera, f: Frame) => void }

export const places = new Map<PlaceName, Place>()
