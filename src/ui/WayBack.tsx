import { useEffect } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { scrollToPage } from '../state/input'
import { pageTop, SPOTS } from '../state/spots'
import { useStage } from '../state/stage'

/**
 * Over the picture of every place: its left and right edge lead back to the control room, and so does
 * Escape; a click on the middle goes on to the page below. Without a mouse one small button stays.
 */
export function WayBack() {
  const { pathname } = useLocation(), navigate = useNavigate()
  const shown = useStage((s) => s.place === 'inside' && s.settled && !!s.view.spot)
  // pages further in have their own way back
  const near = SPOTS.some((s) => s.path === pathname)
  useEffect(() => {
    if (!near) return
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented || !useStage.getState().settled || window.scrollY > pageTop() / 2) return
      if (document.querySelector('dialog[open], [role="dialog"], [role="listbox"]') || (e.target as Element).closest?.('input, select, textarea')) return
      void navigate('/')
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [near, navigate])
  return (
    <div className="way-back" data-shown={shown} inert={!shown}>
      <Link to="/" className="edge"><span>Back to control room</span></Link>
      <button type="button" aria-label="Open the page" data-cursor="Open the page" tabIndex={-1} onClick={scrollToPage} />
      <Link to="/" className="edge right" tabIndex={-1} aria-hidden="true"><span>Back to control room</span></Link>
    </div>
  )
}
