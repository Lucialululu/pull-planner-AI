import gsap from 'gsap'
import { still } from '../state/input'

/** Opens something from nothing to its full height, or closes it, and calls back when it is done. */
export function unfold(el: HTMLElement, open: boolean, done?: () => void) {
  gsap.killTweensOf(el)
  if (still.matches) return void done?.()
  if (open) gsap.from(el, { height: 0, opacity: 0, paddingTop: 0, paddingBottom: 0, duration: 0.6, ease: 'expo.inOut', clearProps: 'height,opacity,padding', onComplete: done })
  else gsap.to(el, { height: 0, opacity: 0, paddingTop: 0, paddingBottom: 0, duration: 0.45, ease: 'expo.inOut', onComplete: done })
}

/** Scrolls until `el` stands right below the navigation, also while the page is still growing. My own scrolling wins. */
export function glideTo(el: HTMLElement) {
  const goal = () => el.getBoundingClientRect().top + window.scrollY - 60
  if (still.matches) return window.scrollTo(0, goal())
  const from = window.scrollY, run = { p: 0 }
  const tween = gsap.to(run, { p: 1, duration: 0.7, ease: 'expo.inOut', onUpdate: () => window.scrollTo(0, from + (goal() - from) * run.p), onComplete: () => stop() })
  const stop = () => { tween.kill(); window.removeEventListener('wheel', stop); window.removeEventListener('touchstart', stop) }
  window.addEventListener('wheel', stop, { passive: true })
  window.addEventListener('touchstart', stop, { passive: true })
}
