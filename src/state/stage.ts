import gsap from 'gsap'
import { create } from 'zustand'
import { config } from '../scene/scene.config'
import { still } from './input'
import { spotOf } from './spots'

export type PlaceName = 'ship' | 'inside' | 'tunnel'
/** What the camera looks at inside: one of the rooms (0 is the lobby), filling the window or the top of a page. */
export type View = { spot: number; page: boolean }

const params = new URLSearchParams(location.search)
/** Dev only: ?study=<pitch>,<yaw> in degrees shows the ship alone and still, ?inside starts in the lobby. */
export const study = import.meta.env.DEV && params.has('study') ? params.get('study')!.split(',').map(Number) : null

// once inside, home shows the lobby for the rest of the browser session
const ARRIVED = 'arrived'
const arrived = () => sessionStorage.setItem(ARRIVED, 'yes')
if (location.pathname !== '/' || (import.meta.env.DEV && params.has('inside'))) arrived()
const homePlace = (): PlaceName => (sessionStorage.getItem(ARRIVED) === 'yes' ? 'inside' : 'ship')
const viewOf = (path: string): View => ({ spot: spotOf(path), page: path !== '/' })

type Stage = {
  place: PlaceName
  view: View
  /** what the mouse or the keyboard points at: the ship, a room, or one of the news boards */
  hover: string | null
  /** nothing is moving between places */
  settled: boolean
  /** the jump is playing */
  jumping: boolean
  /** the page is scrolled past the picture, so there is nothing to draw */
  away: boolean
  point: (at: string | null) => void
}

// Everything in these objects changes every frame while something moves, so it is not React state.

/** The crossfade in progress. The view only matters inside. */
export const fade: { from: PlaceName | null; view: View; t: number; /** the old view walks towards the door */ door: boolean } = { from: null, view: viewOf('/'), t: 1, door: false }
/** The camera on its way to the current view. `start` asks the scene to remember where it was. */
export const flight = { t: 1, start: false }
/** The jump. The numbers run from 0 to 1. */
export const jump = { mode: null as null | 'charge' | 'leave' | 'tunnel' | 'arrive', charge: 0, leave: 0, speed: 0, walls: 0, bend: 0, open: 0 }
/** Asks for a frame when the scene is resting. */
export const wake = { invalidate: () => {} }

let fadeTween: gsap.core.Tween | undefined
let moving: gsap.core.Animation | undefined

export const useStage = create<Stage>((set, get) => ({
  place: homePlace(),
  view: viewOf(location.pathname),
  hover: null,
  settled: true,
  jumping: false,
  away: false,
  point: (hover) => {
    if (hover !== get().hover) set({ hover })
    wake.invalidate()
  },
}))

function startFade(from: PlaceName, view: View, duration: number, door = false) {
  fadeTween?.kill()
  Object.assign(fade, { from, view, t: 0, door })
  useStage.setState({ settled: false })
  fadeTween = gsap.to(fade, {
    t: 1,
    duration,
    ease: 'power2.inOut',
    onUpdate: () => wake.invalidate(),
    onComplete: () => { fade.from = null; rest() },
  })
}

function rest() {
  if (!fade.from && !moving?.isActive() && !jump.mode) useStage.setState({ settled: true })
  wake.invalidate()
}

// ---------------------------------------------------------------- moving about inside

let throughDoor = false
/** The next way to the lobby leads through the door of the room, and not back the way I came. */
export const takeDoor = () => void (throughDoor = true)

/** The scene follows the address. */
export function show(path: string) {
  const door = throughDoor && !still.matches
  throughDoor = false
  const view = viewOf(path)
  const { place, view: old, settled } = useStage.getState()
  if (view.spot === old.spot && view.page === old.page) return
  if (jump.mode) endJump()
  moving?.kill()
  // between the lobby and a room the camera flies through the doorway; from room to room the picture changes over
  if (place === 'inside' && settled && !door && !still.matches && (!view.spot || !old.spot || view.spot === old.spot)) {
    Object.assign(flight, { t: 0, start: true })
    useStage.setState({ view, hover: null, settled: false })
    moving = gsap.to(flight, { t: 1, duration: config.motion.fly, ease: 'power3.inOut', onUpdate: () => wake.invalidate(), onComplete: rest })
  } else {
    flight.t = 1
    startFade(place, old, still.matches ? 0.3 : door ? config.motion.door : place === 'inside' ? 0.55 : config.motion.crossfade, door)
    arrived()
    useStage.setState({ place: 'inside', view, hover: null })
  }
}

/** Back out into space, to see the ship and jump again. */
export function goOutside() {
  if (useStage.getState().place !== 'inside') return
  startFade('inside', useStage.getState().view, still.matches ? 0.3 : config.motion.crossfade)
  useStage.setState({ place: 'ship', hover: null })
}

// ---------------------------------------------------------------- the jump

let ready = false
let whenReady: (() => void) | null = null
/** Called by the scene as soon as the room is built and warmed up. */
export function insideReady() {
  ready = true
  whenReady?.()
  whenReady = null
}

export function board() {
  const { place, view } = useStage.getState()
  if (place !== 'ship' || jump.mode) return
  flight.t = 1
  if (still.matches) {
    arrived()
    startFade('ship', view, 0.35)
    return useStage.setState({ place: 'inside', hover: null })
  }
  const c = config.jump
  Object.assign(jump, { mode: 'charge', charge: 0, leave: 0, speed: 0, walls: 0, bend: 0, open: 0 })
  useStage.setState({ jumping: true, settled: false, hover: null })
  moving = gsap.timeline()
    .to(jump, { charge: 1, duration: c.charge, ease: 'power2.out' })
    .call(() => void (jump.mode = 'leave'))
    .to(jump, { leave: 1, duration: c.leave, ease: 'power1.in' }, c.charge)
    .to(jump, { speed: 1, duration: 0.85, ease: 'power2.in' }, c.charge)
    .to(jump, { walls: 1, duration: 0.6, ease: 'sine.inOut' }, c.charge + 0.3)
    // the tunnel winds, then straightens so its end lies right ahead
    .to(jump, { bend: 1, duration: 0.5, ease: 'sine.inOut' }, c.charge + 0.35)
    .to(jump, { bend: 0, duration: 0.5, ease: 'sine.inOut' }, c.charge + c.run - 0.5)
    .call(() => void (jump.mode = 'tunnel'), [], c.charge + c.leave)
    // if the room is not ready the tunnel simply runs on
    .call(() => { if (ready) arrive(); else whenReady = arrive }, [], c.charge + c.run)
}

function arrive() {
  if (!jump.mode) return
  arrived()
  jump.mode = 'arrive'
  useStage.setState({ place: 'inside' })
  moving = gsap.timeline({ onComplete: endJump })
    .to(jump, { open: 1, duration: config.jump.arrive, ease: 'none' })
    .to(jump, { speed: 0.04, duration: config.jump.arrive, ease: 'power2.out' }, 0)
}

function endJump() {
  moving?.kill()
  whenReady = null
  jump.mode = null
  useStage.setState({ jumping: false })
  rest()
}

/** A click, Enter or Escape finishes whatever is moving. */
export function skip() {
  if (jump.mode) {
    if (!ready) return
    const from = jump.mode === 'charge' || jump.mode === 'leave' ? 'ship' : 'tunnel'
    const opening = jump.mode === 'arrive'
    endJump()
    arrived()
    useStage.setState({ place: 'inside' })
    if (!opening) startFade(from, useStage.getState().view, 0.3)
  } else if (moving?.isActive()) moving.progress(1)
  else if (fade.from) fadeTween?.progress(1)
}

// Dev only: lets a test slow the motion down and see how far it is
if (import.meta.env.DEV) Object.assign(window, { stage: { jump, flight, fade, useStage, all: gsap.globalTimeline, time: () => (jump.mode === 'arrive' ? config.jump.charge + config.jump.run : jump.mode ? 0 : 99) + (jump.mode ? moving!.time() : 0) } })
