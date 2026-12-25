import { pageTop } from './spots'

/** Mouse position over the window, -1..1 with y up. Mutable; read in frame loops. */
export const mouse = { x: 0, y: 0 }

export const still = window.matchMedia('(prefers-reduced-motion: reduce)')

/** Down to where the page has the whole window. */
export const scrollToPage = () => window.scrollTo({ top: pageTop(), behavior: still.matches ? 'auto' : 'smooth' })

export function trackMouse() {
  const move = (e: PointerEvent) => {
    if (e.pointerType === 'touch') return
    mouse.x = (e.clientX / window.innerWidth) * 2 - 1
    mouse.y = 1 - (e.clientY / window.innerHeight) * 2
  }
  const gone = () => (mouse.x = mouse.y = 0)
  window.addEventListener('pointermove', move)
  document.documentElement.addEventListener('pointerleave', gone)
  return () => {
    window.removeEventListener('pointermove', move)
    document.documentElement.removeEventListener('pointerleave', gone)
  }
}
