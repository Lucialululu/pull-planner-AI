import gsap from 'gsap'
import { create } from 'zustand'
import { config } from '../scene/scene.config'
import { still } from './input'
import { spotOf, type SpotId } from './spots'

export type PlaceName = 'ship' | 'inside' | 'tunnel'
/** What the camera looks at inside: one of the places to go to, or the whole control room (null). */
export type View = { spot: SpotId | null; page: boolean }

const params = new URLSearchParams(location.search)
/** Dev only: ?study=<pitch>,<yaw> in degrees shows the ship alone and still, ?inside starts in the control room. */
export const study = import.meta.env.DEV && params.has('study') ? params.get('study')!.split(',').map(Number) : null

// once inside, home shows the control room for the rest of the browser session
const ARRIVED = 'arrived'
const arrived = () => sessionStorage.setItem(ARRIVED, 'yes')
if (location.pathname !== '/' || (import.meta.env.DEV && params.has('inside'))) arrived()
const homePlace = (): PlaceName => (sessionStorage.getItem(ARRIVED) === 'yes' ? 'inside' : 'ship')
const viewOf = (path: string): View => ({ spot: spotOf(path), page: path !== '/' })

type Stage = {
  place: PlaceName
  view: View
  /** what the mouse or the keyboard points at */
  hover: 'ship' | SpotId | null
  /** nothing is moving between places */
  settled: boolean
  /** the jump is playing */
  jumping: boolean
  /** the page is scrolled past the picture, so there is nothing to draw */
  away: boolean
  point: (at: 'ship' | SpotId | null) => void
}

// Everything in these objects changes every frame while something moves, so it is not React state.

/** The crossfade in progress. The view only matters inside. */
export const fade: { from: PlaceName | null; view: View; t: number } = { from: null, view: viewOf('/'), t: 1 }
/** The camera on its way to the current view. `start` asks the scene to remember where it was. */
export const flight = { t: 1, start: false }
/**
 * The jump. The numbers run from 0 to 1. Inwards: charge, leave, tunnel, arrive. Outwards the room
 * dissolves, the lines run backwards, and the ship comes into view: dissolve, back, emerge.
 */
export const jump = { mode: null as null | 'charge' | 'leave' | 'tunnel' | 'arrive' | 'dissolve' | 'back' | 'emerge', out: false, charge: 0, leave: 0, speed: 0, rush: 0, twist: 0, open: 0, emerge: 0 }
const START = { charge: 0, leave: 0, speed: 0, rush: 0, twist: 0, open: 0, emerge: 0 }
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

function startFade(from: PlaceName, view: View, duration: number) {
  fadeTween?.kill()
  Object.assign(fade, { from, view, t: 0 })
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

/** How long the camera takes from one place to another. */
function flightTime(a: SpotId | null, b: SpotId | null) {
  const m = config.motion, way = b ?? a
  if (a && b) return isPlanet(a) && isPlanet(b) ? m.space : m.cross
  return way === 'upcoming' ? m.climb : isPlanet(way) ? m.space : m.lean
}
const isPlanet = (s: SpotId | null) => s === 'news' || s === 'leaks'

/** The scene follows the address. */
export function show(path: string) {
  const view = viewOf(path)
  const { place, view: old } = useStage.getState()
  if (view.spot === old.spot && view.page === old.page) return
  if (jump.mode) endJump()
  moving?.kill()
  // it is all one ship: the camera goes there from wherever it is, also halfway to somewhere else
  if (place === 'inside' && !fade.from && !still.matches) {
    Object.assign(flight, { t: 0, start: true })
    useStage.setState({ view, hover: null, settled: false })
    moving = gsap.to(flight, { t: 1, duration: flightTime(old.spot, view.spot), ease: 'sine.inOut', onUpdate: () => wake.invalidate(), onComplete: rest })
  } else {
    flight.t = 1
    startFade(place, old, still.matches ? 0.3 : config.motion.crossfade)
    arrived()
    useStage.setState({ place: 'inside', view, hover: null })
  }
}

/** Back out into space, to see the ship and jump again. */
export function goOutside() {
  if (useStage.getState().place !== 'inside' || jump.mode) return
  if (still.matches || !ready) {
    startFade('inside', useStage.getState().view, still.matches ? 0.3 : config.motion.crossfade)
    return useStage.setState({ place: 'ship', hover: null })
  }
  moving?.kill()
  flight.t = 1
  const c = config.jump
  Object.assign(jump, START, { mode: 'dissolve', out: true, open: 1, rush: 1 })
  useStage.setState({ jumping: true, settled: false, hover: null })
  moving = gsap.timeline({ onComplete: endJump })
    .to(jump, { open: 0, duration: c.dissolve, ease: 'none' })
    .to(jump, { speed: 1, duration: c.dissolve, ease: 'sine.in' }, 0)
    .to(jump, { twist: -0.9, duration: c.dissolve + c.back, ease: 'sine.inOut' }, 0)
    .call(() => void (jump.mode = 'back'), [], c.dissolve)
    .to(jump, { rush: 0, duration: c.back, ease: 'power1.inOut' }, c.dissolve)
    .call(() => { jump.mode = 'emerge'; useStage.setState({ place: 'ship' }) }, [], c.dissolve + c.back)
    .to(jump, { emerge: 1, duration: c.emerge, ease: 'none' }, c.dissolve + c.back)
    .to(jump, { speed: 0, duration: c.emerge * 0.8, ease: 'power2.out' }, c.dissolve + c.back)
    .to(jump, { twist: 0, duration: c.emerge * 0.8, ease: 'sine.out' }, c.dissolve + c.back)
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

let cutShort = -Infinity
export function board() {
  const { place, view } = useStage.getState()
  // whoever cut the way out short with a click may click once more, right where the button appears
  if (place !== 'ship' || jump.mode || performance.now() - cutShort < 600) return
  flight.t = 1
  if (still.matches) {
    arrived()
    startFade('ship', view, 0.35)
    return useStage.setState({ place: 'inside', hover: null })
  }
  const c = config.jump
  Object.assign(jump, START, { mode: 'charge', out: false })
  useStage.setState({ jumping: true, settled: false, hover: null })
  moving = gsap.timeline()
    .to(jump, { charge: 1, duration: c.charge, ease: 'power2.out' })
    .call(() => void (jump.mode = 'leave'))
    .to(jump, { leave: 1, duration: c.leave, ease: 'power1.in' }, c.charge)
    .to(jump, { speed: 1, duration: 1, ease: 'power2.in' }, c.charge)
    // the lines wind up one way, swing over to the other, and the view rushes in
    .to(jump, { twist: 1, duration: 0.95, ease: 'sine.inOut' }, c.charge + 0.15)
    .to(jump, { twist: -0.8, duration: c.run - 1.1, ease: 'sine.inOut' }, c.charge + 1.1)
    .to(jump, { rush: 1, duration: c.run - 0.5, ease: 'power2.in' }, c.charge + 0.5)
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
    .to(jump, { speed: 0, duration: config.jump.arrive, ease: 'sine.in' }, 0)
    .to(jump, { twist: 0, duration: config.jump.arrive, ease: 'sine.inOut' }, 0)
}

function endJump() {
  moving?.kill()
  whenReady = null
  jump.mode = null
  jump.out = false
  useStage.setState({ jumping: false })
  rest()
}

/** Escape finishes whatever is moving; a click or Enter only the jump, so that a click on the way to a room can lead elsewhere. */
export function skip(all = true) {
  if (!all && !jump.mode) return
  if (jump.out) {
    cutShort = performance.now()
    const from = jump.mode === 'dissolve' ? 'inside' : 'tunnel'
    const opening = jump.mode === 'emerge'
    endJump()
    useStage.setState({ place: 'ship' })
    if (!opening) startFade(from, useStage.getState().view, 0.3)
  } else if (jump.mode) {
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
if (import.meta.env.DEV) Object.assign(window, { stage: { jump, flight, fade, useStage, all: gsap.globalTimeline, moving: () => moving?.time() ?? 0, time: () => (jump.mode === 'arrive' ? config.jump.charge + config.jump.run : jump.mode ? 0 : 99) + (jump.mode ? moving!.time() : 0) } })
