import gsap from 'gsap'
import { still } from '../state/input'

/** Where a picture is, and what its frame lets through. */
export type Pose = { box: DOMRect; clip: string }
const percent = (n: number) => `${(n * 100).toFixed(2)}%`
const WHOLE = 'polygon(0% 0%, 100% 0%, 100% 100%, 100% 100%, 0% 100%, 0% 0%)'

/** `cut` is the size of the two cut corners, as a share of the width of the frame. */
export function poseOf(picture: Element, frame?: Element | null, cut = 0.08): Pose {
  const box = picture.getBoundingClientRect()
  if (!frame) return { box, clip: WHOLE }
  const f = frame.getBoundingClientRect(), c = f.width * cut
  const at = (x: number, y: number) => `${percent((x - box.left) / box.width)} ${percent((y - box.top) / box.height)}`
  return { box, clip: `polygon(${at(f.left + c, f.top)}, ${at(f.right, f.top)}, ${at(f.right, f.bottom - c)}, ${at(f.right - c, f.bottom)}, ${at(f.left, f.bottom)}, ${at(f.left, f.top + c)})` }
}

let land: (() => void) | null = null
/** A copy of a picture flies from one frame to another; the real one there shows itself when it has landed. */
export function fly(picture: Element, from: Pose, target: HTMLElement, to: Pose, seconds = 0.65) {
  land?.()
  if (still.matches || !to.box.width) return
  const ghost = document.createElement('div')
  ghost.className = 'ghost'
  ghost.setAttribute('aria-hidden', 'true')
  Object.assign(ghost.style, { left: `${to.box.left}px`, top: `${to.box.top}px`, width: `${to.box.width}px`, height: `${to.box.height}px` })
  const copy = picture.cloneNode(true) as HTMLElement
  copy.removeAttribute('style')
  ghost.append(copy)
  document.body.append(ghost)
  target.style.visibility = 'hidden'
  const middle = (b: DOMRect) => [b.left + b.width / 2, b.top + b.height / 2]
  const [ax, ay] = middle(from.box), [bx, by] = middle(to.box)
  const tween = gsap.fromTo(ghost, { x: ax - bx, y: ay - by, scale: from.box.width / to.box.width, clipPath: from.clip }, { x: 0, y: 0, scale: 1, clipPath: to.clip, duration: seconds, ease: 'expo.inOut', onComplete: () => land?.() })
  land = () => {
    land = null
    tween.kill()
    target.style.visibility = ''
    ghost.remove()
  }
}

// from one page to the next: the first one leaves a note, the second one reads it
let note: { id: string; picture: Element; pose: Pose; at: number } | null = null
export const takeOff = (id: string, picture: Element | null | undefined, frame?: Element | null, cut?: number) => {
  note = picture ? { id, picture: picture.cloneNode(true) as Element, pose: poseOf(picture, frame, cut), at: performance.now() } : null
}
export const noted = (id?: string) => (note && performance.now() - note.at < 700 && (!id || note.id === id) ? note : null)
export const forget = () => { note = null }
