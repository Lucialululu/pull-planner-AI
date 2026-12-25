import { lazy, Suspense, useEffect, useLayoutEffect } from 'react'
import { Link, Navigate, NavLink, Route, Routes, useLocation, useNavigationType } from 'react-router'
import { Characters } from './pages/Characters'
import { Home } from './pages/Home'
import { Mine } from './pages/Mine'
import { News, Upcoming } from './pages/Later'
import { useRoster } from './roster/store'
import Stage from './scene/Stage'
import { trackMouse } from './state/input'
import { show, skip, study, useStage } from './state/stage'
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
  const jumping = useStage((s) => s.jumping)
  const problem = useRoster((s) => s.problem)
  const status = useRoster((s) => s.status)
  useEffect(trackMouse, [])
  useEffect(() => void useRoster.getState().load(), [])

  // the camera follows the address
  useEffect(() => show(pathname), [pathname])
  const page = `/${pathname.split('/')[1]}`
  // a page starts at its top, except when going back
  const how = useNavigationType()
  useLayoutEffect(() => { if (how !== 'POP') window.scrollTo(0, 0) }, [page, how])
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
    <div className="app" data-place={place} data-jumping={jumping} data-flat={!canDraw} data-pointing={hover !== null} onPointerDownCapture={skip}>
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
            <Route path="/" element={<Home drawn={canDraw} />} />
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
