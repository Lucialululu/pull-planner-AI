import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { Link, Navigate, NavLink, Route, Routes, useLocation } from 'react-router'
import { Characters } from './pages/Characters'
import { Home, PlainHome } from './pages/Home'
import { Mine } from './pages/Mine'
import { News, Upcoming } from './pages/Later'
import { useRoster } from './roster/store'
import Stage from './scene/Stage'
import { trackMouse } from './state/input'
import { comeHome, leaveHome, skip, study, useStage } from './state/stage'
import { Cursor } from './ui/Cursor'

const DevPanel = import.meta.env.DEV ? lazy(() => import('./scene/DevPanel')) : null

/** Without WebGL everything still works, only the drawings are missing. */
const canDraw = !!document.createElement('canvas').getContext('webgl2')

function Missing() {
  return <main className="page"><div className="empty"><h1>There is no such page</h1><p><Link to="/">Go home</Link></p></div></main>
}

export function App() {
  const { pathname } = useLocation()
  const home = pathname === '/'
  const place = useStage((s) => s.place)
  const hover = useStage((s) => s.hover)
  const problem = useRoster((s) => s.problem)
  const status = useRoster((s) => s.status)
  const [scrolled, setScrolled] = useState(false)
  useEffect(trackMouse, [])
  useEffect(() => {
    const look = () => setScrolled(window.scrollY > 60)
    window.addEventListener('scroll', look, { passive: true })
    return () => window.removeEventListener('scroll', look)
  }, [])
  useEffect(() => void useRoster.getState().load(), [])

  // the scene follows the address: the ship until I have been inside, then the rooms
  const before = useRef(pathname)
  useEffect(() => {
    if (home) comeHome(before.current)
    else leaveHome()
    before.current = pathname
  }, [home, pathname])
  const page = `/${pathname.split('/')[1]}`
  // a page starts at its top; home goes back to where it was by itself
  useEffect(() => { if (page !== '/') window.scrollTo(0, 0) }, [page])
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
    <div className="app" data-scrolled={scrolled && !home} data-pointing={hover !== null && place !== 'page'} onPointerDownCapture={skip}>
      {canDraw && <Stage />}
      {study === null && (
        <>
          <nav className="nav" aria-label="Pages">
            <NavLink to="/" end>Home</NavLink>
            <NavLink to="/upcoming">Upcoming</NavLink>
            <NavLink to="/news">News</NavLink>
            <NavLink to="/characters">All characters</NavLink>
            <NavLink to="/mine">My characters</NavLink>
          </nav>
          <Routes>
            <Route path="/" element={canDraw ? <Home /> : <PlainHome />} />
            <Route path="/characters/:id?" element={<Characters />} />
            <Route path="/mine/:id?" element={<Mine />} />
            <Route path="/upcoming" element={<Upcoming />} />
            <Route path="/news" element={<Navigate to="/news/official" replace />} />
            <Route path="/news/official" element={<News kind="official" />} />
            <Route path="/news/leaks" element={<News kind="leaks" />} />
            <Route path="*" element={<Missing />} />
          </Routes>
          {problem && status === 'ready' && (
            <div className="problem" role="alert"><p>{problem}</p><button type="button" className="text-button" onClick={useRoster.getState().dismiss}>Dismiss</button></div>
          )}
          <Cursor />
        </>
      )}
      {DevPanel && study === null && home && <Suspense><DevPanel /></Suspense>}
    </div>
  )
}
