import gsap from 'gsap'
import { still } from '../state/input'

const PULL = 0.28
const WHICH = '.box-button, [data-magnet]'

/** Every important button leans towards the mouse while it is over it, and springs back. One listener for all of them. */
export function magnets() {
  let held: HTMLElement | null = null
  const release = () => {
    if (held) gsap.to(held, { x: 0, y: 0, duration: 0.8, ease: 'elastic.out(1, 0.4)', overwrite: 'auto', clearProps: 'transform' })
    held = null
  }
  const move = (e: PointerEvent) => {
    if (still.matches || e.pointerType === 'touch') return
    const el = e.target instanceof Element ? e.target.closest<HTMLElement>(WHICH) : null
    if (el !== held) release()
    if (!el || el.matches(':disabled')) return
    held = el
    // where it would be without leaning, so it never chases itself
    const r = el.getBoundingClientRect()
    const x = e.clientX - (r.left + r.width / 2 - Number(gsap.getProperty(el, 'x')))
    const y = e.clientY - (r.top + r.height / 2 - Number(gsap.getProperty(el, 'y')))
    gsap.to(el, { x: x * PULL, y: y * PULL, duration: 0.35, ease: 'power3.out', overwrite: 'auto' })
  }
  window.addEventListener('pointermove', move)
  document.documentElement.addEventListener('pointerleave', release)
  return () => {
    window.removeEventListener('pointermove', move)
    document.documentElement.removeEventListener('pointerleave', release)
  }
}
