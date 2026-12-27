import type * as THREE from 'three'
import type { PlaceName, View } from '../state/stage'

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
  /** what the camera looks at inside */
  view: View
}

/** A place the camera can be. Each one sets up its own view and materials before it is drawn. */
export type Place = {
  group: THREE.Group
  prepare: (camera: THREE.PerspectiveCamera, f: Frame) => void
  /** draws the picture itself, into `to` or onto the screen, where one plain drawing of the scene is not enough */
  draw?: (gl: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, to: THREE.WebGLRenderTarget | null) => void
  /** gets everything ready that would take long the first time */
  warm?: (gl: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera) => Promise<void>
}

export const places = new Map<PlaceName, Place>()
