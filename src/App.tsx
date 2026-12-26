import { lazy, Suspense, useEffect, useLayoutEffect, useRef } from 'react'
import { Link, Navigate, NavLink, Route, Routes, useLocation, useNavigationType } from 'react-router'
import { Characters } from './pages/Characters'
import { Home } from './pages/Home'
import { Mine } from './pages/Mine'
import { JobNote } from './news/UpdateBar'
import { News } from './pages/News'
import { Review } from './pages/Review'
import { Coming, Upcoming } from './pages/Upcoming'
import { useRoster } from './roster/store'
import Stage from './scene/Stage'
import { scrollToPage, trackMouse } from './state/input'
import { pageTop, spotOf } from './state/spots'
import { show, skip, study, useStage } from './state/stage'
import { Cursor } from './ui/Cursor'

const DevPanel = import.meta.env.DEV ? lazy(() => import('./scene/DevPanel')) : null

/** Without WebGL everything still works, only the drawings are missing. */
const canDraw = !!document.createElement('canvas').getContext('webgl2')

/** What waits below the scene, for the lobby and for each room. */
const BELOW = ['What’s new', 'See the banners', 'Read the news', 'Browse everyone', 'Roster and pulls']

/** A room starts with its scene; pages further in start with their text. Going back or forward returns to where I was. The browser's own way fails when the pages differ in height. */
const places = new Map<string, number>()
function useScroll() {
  const { pathname, key } = useLocation()
  const how = useNavigationType()
  const first = pathname.split('/')[1]
  // the panel of a character and the two sides of the news stay where they are; an announced character is a page of its own
  const page = first === 'upcoming' ? pathname : first
  const spot = spotOf(pathname)
  const further = pathname === '/update' || /^\/upcoming\/./.test(pathname)
  const latest = useRef({ page: '', spot: 0 })
  const veil = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const before = latest.current
    // whoever moves between the pages of one room has seen its scene
    const start = canDraw && (further || (spot && spot === before.spot)) ? pageTop() : 0
    const from = window.scrollY
    if (how === 'POP' && before.page) window.scrollTo(0, places.get(key) ?? start)
    else if (how === 'POP') { if (further && !window.scrollY) window.scrollTo(0, start) } else if (before.page !== page) window.scrollTo(0, start)
    // from the middle of a page into a scene: the scene comes up out of the dark of the page
    if (from - window.scrollY > window.innerHeight / 3) veil.current?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 600, easing: 'ease-in-out' })
    latest.current = { page, spot }
    const keep = () => void places.set(key, window.scrollY)
    keep()
    window.addEventListener('scroll', keep, { passive: true })
    return () => window.removeEventListener('scroll', keep)
  }, [page, spot, further, key, how])
  useEffect(() => {
    // reloading is still up to the browser
    history.scrollRestoration = 'manual'
    const leave = () => void (history.scrollRestoration = 'auto')
    window.addEventListener('pagehide', leave)
    return () => window.removeEventListener('pagehide', leave)
  }, [])
  return veil
}

/** Leads down to the page. While the camera is on its way it steps back. */
function Down() {
  const spot = spotOf(useLocation().pathname)
  const here = useStage((s) => s.settled)
  return <div className="down" data-here={here}><button type="button" className="box-button cut lead" onClick={scrollToPage}>{BELOW[spot]}</button></div>
}

function Missing() {
  return <main className="page"><div className="empty"><h1>There is no such page</h1><p><Link to="/">Go home</Link></p></div></main>
}

export function App() {
  const { pathname } = useLocation()
  const home = pathname === '/'
  const place = useStage((s) => s.place)
  const hover = useStage((s) => s.hover)
  const jumping = useStage((s) => s.jumping)
  const problem = useRoster((s) => s.problem)
  const status = useRoster((s) => s.status)
  useEffect(trackMouse, [])
  useEffect(() => void useRoster.getState().load(), [])

  // the camera follows the address
  useEffect(() => show(pathname), [pathname])
  const veil = useScroll()
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const { jumping, settled } = useStage.getState()
      if (settled || !(e.key === 'Escape' || (jumping && e.key === 'Enter'))) return
      e.preventDefault()
      skip()
    }
    window.addEventListener('keydown', key, true)
    return () => window.removeEventListener('keydown', key, true)
  }, [])

  return (
    <div className="app" data-place={place} data-jumping={jumping} data-flat={!canDraw} data-pointing={hover !== null} onPointerDownCapture={() => skip(false)}>
      {canDraw && <Stage />}
      {study === null && (
        <>
          <nav className="nav" aria-label="Pages">
            <NavLink to="/" end>Home</NavLink>
            <NavLink to="/upcoming">Upcoming</NavLink>
            <NavLink to="/news">News</NavLink>
            <NavLink to="/characters">All characters</NavLink>
            <NavLink to="/mine">My characters</NavLink>
            <JobNote />
          </nav>
          {canDraw && place === 'inside' && !jumping && <Down />}
          <Routes>
            <Route path="/" element={<Home drawn={canDraw} />} />
            <Route path="/characters/:id?" element={<Characters />} />
            <Route path="/mine/:id?" element={<Mine />} />
            <Route path="/upcoming" element={<Upcoming />} />
            <Route path="/upcoming/:id" element={<Coming />} />
            <Route path="/update" element={<Review />} />
            <Route path="/news" element={<Navigate to="/news/official" replace />} />
            <Route path="/news/official" element={<News kind="official" />} />
            <Route path="/news/leaks" element={<News kind="leaks" />} />
            <Route path="*" element={<Missing />} />
          </Routes>
          {problem && status === 'ready' && (
            <div className="problem" role="alert"><p>{problem}</p><button type="button" className="text-button" onClick={useRoster.getState().dismiss}>Dismiss</button></div>
          )}
          <div ref={veil} className="veil" aria-hidden="true" />
          <Cursor />
        </>
      )}
      {DevPanel && study === null && home && <Suspense><DevPanel /></Suspense>}
    </div>
  )
}
