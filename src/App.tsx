import { lazy, Suspense, useEffect, useState } from 'react'
import { Link, NavLink, Route, Routes, useLocation } from 'react-router'
import { Characters } from './pages/Characters'
import { Home } from './pages/Home'
import { Mine } from './pages/Mine'
import { useRoster } from './roster/store'
import Stage from './scene/Stage'
import { trackMouse } from './state/input'
import { arrived, skipFade, study, useStage } from './state/stage'
import { Cursor } from './ui/Cursor'

const DevPanel = import.meta.env.DEV ? lazy(() => import('./scene/DevPanel')) : null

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

  // the scene follows the address: the ship until I have been inside, then the room
  useEffect(() => {
    const now = useStage.getState().place
    if (!home) useStage.getState().go('page')
    else if (now === 'page') useStage.getState().go(arrived() ? 'observatory' : 'ship')
  }, [home])
  const page = `/${pathname.split('/')[1]}`
  useEffect(() => void window.scrollTo(0, 0), [page])

  return (
    <div className="app" data-scrolled={scrolled} data-pointing={hover && place === 'ship'} onPointerDownCapture={skipFade}>
      <Stage />
      {study === null && (
        <>
          <nav className="nav" aria-label="Pages">
            <NavLink to="/" end>Home</NavLink>
            <NavLink to="/characters">All characters</NavLink>
            <NavLink to="/mine">My characters</NavLink>
          </nav>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/characters/:id?" element={<Characters />} />
            <Route path="/mine/:id?" element={<Mine />} />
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
