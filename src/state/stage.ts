import gsap from 'gsap'
import { create } from 'zustand'
import { config } from '../scene/scene.config'
import { still } from './input'
import { roomOf } from './rooms'

export type PlaceName = 'ship' | 'inside' | 'page' | 'tunnel'

const params = new URLSearchParams(location.search)
/** Dev only: ?study=<pitch>,<yaw> in degrees shows the ship alone and still, ?stop=<0-4> starts inside at a room. */
export const study = import.meta.env.DEV && params.has('study') ? params.get('study')!.split(',').map(Number) : null
const devStop = import.meta.env.DEV && params.has('stop') ? Number(params.get('stop')) : null

// once inside, coming home later lands inside again for the rest of the browser session
const ARRIVED = 'arrived'
const homePlace = (): PlaceName => (sessionStorage.getItem(ARRIVED) === 'yes' || devStop !== null ? 'inside' : 'ship')
const first: PlaceName = location.pathname !== '/' ? 'page' : homePlace()

type Stage = {
  place: PlaceName
  /** what the mouse or the keyboard points at: the ship, a room, or one of the news boards */
  hover: string | null
  /** nothing is moving between places */
  settled: boolean
  /** the jump is playing */
  jumping: boolean
  /** passing through a gate, so the words of the room are out of the way */
  flying: boolean
  /** where the camera stands inside: 0 is the whole ship, 1 to 4 are the rooms */
  stop: number
  /** the home scenes are built the first time they are needed, so pages open fast */
  homeNeeded: boolean
  point: (at: string | null) => void
  go: (to: PlaceName) => void
}

// Everything in these objects changes every frame while something moves, so it is not React state.

/** The crossfade in progress. The stop only matters inside. */
export const fade: { from: PlaceName | null; fromStop: number; t: number } = { from: null, fromStop: 0, t: 1 }
/** How far along the ship the page is scrolled, and where the camera is by now. */
export const view = { stop: devStop ?? 0, eased: devStop ?? 0 }
/** Flying through the gate of a room: 0 stands in front of it, 1 is through. */
export const flight = { room: 0, t: 0 }
/** The jump. The numbers run from 0 to 1. */
export const jump = { mode: null as null | 'charge' | 'leave' | 'tunnel' | 'arrive', charge: 0, leave: 0, speed: 0, walls: 0, bend: 0, open: 0 }
/** Asks for a frame when the scene is resting. */
export const wake = { invalidate: () => {} }

let fadeTween: gsap.core.Tween | undefined
let moving: gsap.core.Animation | undefined

export const useStage = create<Stage>((set, get) => ({
  place: first,
  hover: null,
  settled: true,
  jumping: false,
  flying: false,
  stop: Math.round(view.stop),
  homeNeeded: first !== 'page',
  point: (hover) => {
    if (hover !== get().hover) set({ hover })
    wake.invalidate()
  },
  go: (to) => {
    const from = get().place
    if (to === from) return
    if (to === 'inside') sessionStorage.setItem(ARRIVED, 'yes')
    startFade(from, view.eased, still.matches ? 0.35 : from === 'page' || to === 'page' ? 0.45 : config.motion.crossfade)
    set({ place: to, hover: null, homeNeeded: get().homeNeeded || to !== 'page' })
  },
}))

function startFade(from: PlaceName, fromStop: number, duration: number) {
  fadeTween?.kill()
  Object.assign(fade, { from, fromStop, t: 0 })
  useStage.setState({ settled: false })
  fadeTween = gsap.to(fade, {
    t: 1,
    duration,
    ease: 'power2.inOut',
    onUpdate: () => wake.invalidate(),
    onComplete: () => {
      fade.from = null
      // behind a page the camera can go back to its place in the room
      if (useStage.getState().place === 'page') {
        moving?.kill()
        flight.t = 0
      }
      rest()
    },
  })
}

function rest() {
  if (!fade.from && !moving?.isActive() && !jump.mode) useStage.setState({ settled: true, flying: false })
  wake.invalidate()
}

// ---------------------------------------------------------------- scrolling along the ship

/** Called while the home page scrolls. */
export function scrolledTo(stop: number) {
  const near = Math.round(stop)
  const before = useStage.getState().stop
  if (still.matches) {
    // no travelling with reduced motion: one picture fades into the next
    if (near !== before) startFade('inside', before, 0.3)
    view.stop = view.eased = near
  } else view.stop = stop
  if (near !== before) useStage.setState({ stop: near })
  wake.invalidate()
}

// ---------------------------------------------------------------- flights between rooms and pages

/** Flies through the gate of a room. `open` shows the page that waits behind it. */
export function enter(room: number, open: () => void) {
  if (still.matches || useStage.getState().place !== 'inside') return open()
  if (moving?.isActive()) return
  let opened = false
  const arrive = () => {
    if (!opened) {
      opened = true
      open()
    }
  }
  flight.room = room
  useStage.setState({ settled: false, hover: null, flying: true })
  moving = gsap.to(flight, {
    t: 1,
    duration: config.motion.enter,
    ease: 'power2.in',
    onUpdate: () => { if (flight.t > 0.62) arrive() },
    onComplete: () => { arrive(); rest() },
  })
}

/** From a page back home. If I stood in front of its room before, the flight runs backwards. */
export function comeHome(from: string) {
  const { place, go } = useStage.getState()
  if (place !== 'page') return
  const to = homePlace()
  const room = roomOf(from)
  moving?.kill()
  flight.t = 0
  view.eased = view.stop
  go(to)
  if (to !== 'inside' || still.matches || room < 0 || room !== Math.round(view.stop) - 1) return
  flight.room = room
  flight.t = 1
  useStage.setState({ flying: true })
  moving = gsap.to(flight, {
    t: 0,
    duration: config.motion.leave,
    ease: 'power2.out',
    // the words come back just before the camera stands still
    onUpdate: () => { if (flight.t < 0.12 && useStage.getState().flying) useStage.setState({ flying: false }) },
    onComplete: rest,
  })
}

export function leaveHome() {
  if (jump.mode) endJump()
  useStage.getState().go('page')
}

// ---------------------------------------------------------------- the jump

let ready = false
let whenReady: (() => void) | null = null
/** Called by the scene as soon as the rooms are built and warmed up. */
export function insideReady() {
  ready = true
  whenReady?.()
  whenReady = null
}

export function board() {
  const { place, go } = useStage.getState()
  if (place !== 'ship' || jump.mode) return
  view.stop = view.eased = 0
  useStage.setState({ stop: 0 })
  if (still.matches) return go('inside')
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
    // if the rooms are not ready the tunnel simply runs on
    .call(() => { if (ready) arrive(); else whenReady = arrive }, [], c.charge + c.run)
}

function arrive() {
  if (!jump.mode) return
  sessionStorage.setItem(ARRIVED, 'yes')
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
    sessionStorage.setItem(ARRIVED, 'yes')
    useStage.setState({ place: 'inside' })
    if (!opening) startFade(from, 0, 0.3)
  } else if (moving?.isActive()) moving.progress(1)
  else if (fade.from) fadeTween?.progress(1)
}

// Dev only: lets a test slow the motion down and see how far it is
if (import.meta.env.DEV) Object.assign(window, { stage: { jump, flight, view, fade, useStage, all: gsap.globalTimeline, time: () => (jump.mode === 'arrive' ? config.jump.charge + config.jump.run : jump.mode ? 0 : 99) + (jump.mode ? moving!.time() : 0) } })
