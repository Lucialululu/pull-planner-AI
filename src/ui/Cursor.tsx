import { useEffect, useRef } from 'react'
import { still } from '../state/input'
import { useStage } from '../state/stage'

/**
 * A small ring that follows the mouse and opens to show a word over anything
 * with data-cursor. The normal cursor stays visible, so nothing gets harder to
 * aim at; the ring is not shown for touch, in text fields or in the dev panel.
 */
export function Cursor() {
  const ring = useRef<HTMLDivElement>(null)
  useEffect(() => {
    let id = 0, x = 0, y = 0, tx = 0, ty = 0, last = 0, shown = false
    const el = ring.current!
    const read = (target: EventTarget | null) => {
      const t = target instanceof Element ? target : null
      const off = !t || !!t.closest('input:not([type=radio]):not([type=checkbox]), select, textarea, [class*="leva"]')
      const word = off ? '' : (t.closest<HTMLElement>('[data-cursor]')?.dataset.cursor ?? '')
      el.dataset.word = word
      el.dataset.shown = String(!off)
      el.dataset.open = String(!!word)
    }
    const step = (now: number) => {
      const k = still.matches ? 1 : 1 - Math.exp(-22 * Math.min(0.05, (now - last) / 1000))
      last = now
      x += (tx - x) * k
      y += (ty - y) * k
      el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`
      // rests as soon as it has caught up
      id = Math.abs(tx - x) + Math.abs(ty - y) > 0.1 ? requestAnimationFrame(step) : 0
    }
    const move = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return
      tx = e.clientX
      ty = e.clientY
      if (!shown) { shown = true; x = tx; y = ty }
      read(e.target)
      if (!id) { last = performance.now(); id = requestAnimationFrame(step) }
    }
    const gone = () => { shown = false; el.dataset.shown = 'false' }
    // the word can change under a resting mouse: from Add to Remove, or because the scene moved on
    const again = () => setTimeout(() => shown && read(document.elementFromPoint(tx, ty)), 0)
    const click = again
    const stop = useStage.subscribe(again)
    window.addEventListener('pointermove', move)
    window.addEventListener('click', click)
    document.documentElement.addEventListener('pointerleave', gone)
    return () => {
      cancelAnimationFrame(id)
      stop()
      window.removeEventListener('pointermove', move)
      window.removeEventListener('click', click)
      document.documentElement.removeEventListener('pointerleave', gone)
    }
  }, [])
  return <div ref={ring} className="cursor" aria-hidden="true" data-shown="false" />
}
