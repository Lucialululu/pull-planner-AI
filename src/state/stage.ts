import gsap from 'gsap'
import { create } from 'zustand'
import { config } from '../scene/scene.config'
import { still } from './input'

export type PlaceName = 'ship' | 'observatory' | 'page'

const params = new URLSearchParams(location.search)
/** Dev only: ?study=<pitch>,<yaw> in degrees shows the ship alone and still, ?place=observatory starts inside. */
export const study = import.meta.env.DEV && params.has('study') ? params.get('study')!.split(',').map(Number) : null

// once inside, coming home later lands inside again for the rest of the browser session
const ARRIVED = 'arrived'
export const arrived = () => sessionStorage.getItem(ARRIVED) === 'yes'
const inside = arrived() || (import.meta.env.DEV && params.get('place') === 'observatory')
const first: PlaceName = location.pathname !== '/' ? 'page' : inside ? 'observatory' : 'ship'

type Stage = {
  place: PlaceName
  hover: boolean
  /** no crossfade is running */
  settled: boolean
  /** the home scenes are built the first time they are needed, so pages open fast */
  homeNeeded: boolean
  go: (to: PlaceName) => void
  point: (on: boolean) => void
}

/** The crossfade in progress. Read every frame, so not React state. */
export const fade: { from: PlaceName | null; t: number } = { from: null, t: 1 }
let tween: gsap.core.Tween | undefined
/** Asks for a frame when the scene is resting (reduced motion). */
export const wake = { invalidate: () => {} }

export const useStage = create<Stage>((set, get) => ({
  place: first,
  hover: false,
  settled: true,
  homeNeeded: first !== 'page',
  point: (hover) => {
    if (hover !== get().hover) set({ hover })
    wake.invalidate()
  },
  go: (to) => {
    if (to === get().place) return
    tween?.kill()
    fade.from = get().place
    fade.t = 0
    if (to === 'observatory') sessionStorage.setItem(ARRIVED, 'yes')
    set({ place: to, hover: false, settled: false, homeNeeded: get().homeNeeded || to !== 'page' })
    tween = gsap.to(fade, {
      t: 1,
      duration: still.matches ? 0.35 : config.motion.crossfade,
      ease: 'power2.inOut',
      onUpdate: () => wake.invalidate(),
      onComplete: () => {
        fade.from = null
        set({ settled: true })
        wake.invalidate()
      },
    })
  },
}))

/** A click during the crossfade finishes it. */
export function skipFade() {
  if (fade.from) tween?.progress(1)
}
