import gsap from 'gsap'
import { create } from 'zustand'
import { config } from '../scene/scene.config'
import { still } from './input'

export type PlaceName = 'ship' | 'observatory'

const params = new URLSearchParams(location.search)
/** Dev only: ?study=<pitch>,<yaw> in degrees shows the ship alone and still, ?place=observatory starts inside. */
export const study = import.meta.env.DEV && params.has('study') ? params.get('study')!.split(',').map(Number) : null
const first: PlaceName = import.meta.env.DEV && params.get('place') === 'observatory' ? 'observatory' : 'ship'

type Stage = { place: PlaceName; hover: boolean; go: (to: PlaceName) => void; point: (on: boolean) => void }

/** The crossfade in progress. Read every frame, so not React state. */
export const fade: { from: PlaceName | null; t: number } = { from: null, t: 1 }
let tween: gsap.core.Tween | undefined
/** Asks for a frame when the scene is resting (reduced motion). */
export const wake = { invalidate: () => {} }

export const useStage = create<Stage>((set, get) => ({
  place: first,
  hover: false,
  point: (hover) => {
    if (hover !== get().hover) set({ hover })
    wake.invalidate()
  },
  go: (to) => {
    if (to === get().place) return
    tween?.kill()
    fade.from = get().place
    fade.t = 0
    set({ place: to, hover: false })
    tween = gsap.to(fade, {
      t: 1,
      duration: still.matches ? 0.35 : config.motion.crossfade,
      ease: 'power2.inOut',
      onUpdate: () => wake.invalidate(),
      onComplete: () => {
        fade.from = null
        wake.invalidate()
      },
    })
  },
}))

/** A click during the crossfade finishes it. */
export function skipFade() {
  if (fade.from) tween?.progress(1)
}
