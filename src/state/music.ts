import { create } from 'zustand'
import soundtrack from '../assets/soundtrack.m4a'
import { useStage } from './stage'

/** The music is off until I turn it on; after that the browser remembers it. */
const KEY = 'music'
const LOUD = 0.55
/** The file begins and ends with this many seconds of the loop again. Playing only what lies between them closes the loop without a gap, whatever the decoder adds at the ends. See scripts/soundtrack.py. */
const EDGE = 0.5, LOOP = (24 * 4 * 60) / 76

let ctx: AudioContext | undefined
let loud: GainNode, wall: BiquadFilterNode
let loading: Promise<void> | undefined
let resting: ReturnType<typeof setTimeout> | undefined

const remembered = () => { try { return localStorage.getItem(KEY) === 'on' } catch { return false } }

export const useMusic = create<{ on: boolean; failed: boolean; toggle: () => void }>((set, get) => ({
  on: remembered(),
  failed: false,
  toggle: () => {
    const on = !get().on
    set({ on, failed: false })
    try { localStorage.setItem(KEY, on ? 'on' : 'off') } catch { /* then it is only for this visit */ }
    follow()
  },
}))

/** From out in space the music sounds as if it came through the hull. */
const through = () => (useStage.getState().place === 'ship' ? 520 : 16000)

async function load() {
  ctx = new AudioContext({ latencyHint: 'playback' })
  loud = new GainNode(ctx, { gain: 0 })
  wall = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: through(), Q: 0.4 })
  const buffer = await ctx.decodeAudioData(await (await fetch(soundtrack)).arrayBuffer())
  const tape = new AudioBufferSourceNode(ctx, { buffer, loop: true, loopStart: EDGE, loopEnd: EDGE + LOOP })
  tape.connect(wall).connect(loud).connect(ctx.destination)
  tape.start(0, EDGE)
}

/** Fades in or out, and stops the clock while nothing can be heard. */
function follow() {
  const play = useMusic.getState().on && !document.hidden
  if (!play && !ctx) return
  clearTimeout(resting)
  loading ??= load()
  // a click allows sound, so this has to happen right away and not after the file is there
  if (play) void ctx!.resume()
  loading.then(() => {
    const now = useMusic.getState().on && !document.hidden
    loud.gain.setTargetAtTime(now ? LOUD : 0, ctx!.currentTime, now ? 0.7 : 0.18)
    if (!now) resting = setTimeout(() => void ctx!.suspend(), 1200)
  }, () => {
    void ctx?.close()
    ctx = loading = undefined
    useMusic.setState({ on: false, failed: true })
  })
}

/** Keeps the music in step with the window and with where I am. Call once. */
export function startMusic() {
  // browsers allow sound only after the first click or key
  const first = () => { gone(); follow() }
  const gone = () => { window.removeEventListener('pointerup', first); window.removeEventListener('keydown', first) }
  if (useMusic.getState().on) { window.addEventListener('pointerup', first); window.addEventListener('keydown', first) }
  document.addEventListener('visibilitychange', follow)
  const moved = useStage.subscribe((s, before) => { if (ctx && wall && s.place !== before.place) wall.frequency.setTargetAtTime(through(), ctx.currentTime, 0.45) })
  return () => { gone(); moved(); document.removeEventListener('visibilitychange', follow) }
}
