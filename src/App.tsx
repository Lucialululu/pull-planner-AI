import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, Navigate, NavLink, Route, Routes, useLocation, useNavigationType } from 'react-router'
import { Characters } from './pages/Characters'
import { Home } from './pages/Home'
import { Mine } from './pages/Mine'
import { Teams } from './pages/Teams'
import { JobNote } from './news/UpdateBar'
import { Leak, News } from './pages/News'
import { Review } from './pages/Review'
import { Coming, Upcoming } from './pages/Upcoming'
import { useRoster } from './roster/store'
import Stage from './scene/Stage'
import { trackMouse } from './state/input'
import { pageTop, spotOf, type SpotId } from './state/spots'
import { show, skip, study, useStage } from './state/stage'
import { Cursor } from './ui/Cursor'
import { Guard } from './ui/Guard'
import { magnets } from './ui/magnets'
import { Music } from './ui/Music'
import { Roll } from './ui/Roll'
import { WayBack } from './ui/WayBack'

const DevPanel = import.meta.env.DEV ? lazy(() => import('./scene/DevPanel')) : null

/** Without WebGL everything still works, only the drawings are missing. */
const hasWebGL = !!document.createElement('canvas').getContext('webgl2')

/** A page starts with its scene; pages further in start with their text. Going back or forward returns to where I was. The browser's own way fails when the pages differ in height. */
const places = new Map<string, number>()
function useScroll(canDraw: boolean) {
  const { pathname, key } = useLocation()
  const how = useNavigationType()
  const first = pathname.split('/')[1]
  // the panel of a character and the two sides of the news stay where they are; an announced character is a page of its own
  const leak = /^\/news\/leaks\/./.test(pathname)
  const page = first === 'upcoming' || leak ? pathname : first
  // the two planets share a page
  const at = spotOf(pathname), spot = at === 'leaks' ? 'news' : at
  const further = pathname === '/update' || leak || /^\/upcoming\/./.test(pathname)
  const latest = useRef({ page: '', spot: null as SpotId | null })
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
  useEffect(magnets, [])
  useEffect(() => {
    void useRoster.getState().load()
    const back = () => void useRoster.getState().refresh()
    window.addEventListener('focus', back)
    return () => window.removeEventListener('focus', back)
  }, [])

  // the camera follows the address
  useEffect(() => show(pathname), [pathname])
  const [canDraw, setCanDraw] = useState(hasWebGL)
  const veil = useScroll(canDraw)
  // the tab of the browser says where I am
  useEffect(() => {
    const at = document.getElementById('viewer-name')?.getAttribute('aria-label') ?? document.querySelector('main h1')?.textContent
    document.title = home || !at ? 'Pull planner' : `${at} | Pull planner`
  }, [pathname, status, home])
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
      {canDraw && <Guard instead={<></>} onFail={() => setCanDraw(false)}><Stage /></Guard>}
      {study === null && (
        <>
          <nav className="nav" aria-label="Pages">
            <NavLink to="/" end><Roll>Home</Roll></NavLink>
            <NavLink to="/upcoming"><Roll>Upcoming</Roll></NavLink>
            <NavLink to="/news"><Roll>News</Roll></NavLink>
            <NavLink to="/characters"><Roll>All characters</Roll></NavLink>
            <NavLink to="/mine"><Roll>My characters</Roll></NavLink>
            <JobNote />
            <Music />
          </nav>
          {canDraw && <WayBack />}
          <Guard key={pathname.split('/')[1]}><Routes>
            <Route path="/" element={<Home drawn={canDraw} />} />
            <Route path="/characters/:id?" element={<Characters />} />
            <Route path="/mine/teams" element={<Teams />} />
            <Route path="/mine/:id?" element={<Mine />} />
            <Route path="/upcoming" element={<Upcoming />} />
            <Route path="/upcoming/:id" element={<Coming />} />
            <Route path="/update" element={<Review />} />
            <Route path="/news" element={<Navigate to="/news/official" replace />} />
            <Route path="/news/official" element={<News kind="official" />} />
            <Route path="/news/leaks" element={<News kind="leaks" />} />
            <Route path="/news/leaks/:id" element={<Leak />} />
            <Route path="*" element={<Missing />} />
          </Routes></Guard>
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
