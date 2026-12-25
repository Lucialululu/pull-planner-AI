import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import { byRelease, useRoster } from '../roster/store'
import { tags } from '../scene/rooms/Inside'
import { port } from '../scene/ship/Ship'
import { still } from '../state/input'
import { ROOMS } from '../state/rooms'
import { board, enter, scrolledTo, useStage, view } from '../state/stage'
import { Magnetic } from '../ui/Magnetic'

const walkTo = (stop: number) => window.scrollTo({ top: stop * window.innerHeight, behavior: still.matches ? 'instant' : 'smooth' })

/** Outside: the ship and one label, tied to its docking port by a thin line. */
function Outside({ shown }: { shown: boolean }) {
  const { point } = useStage.getState()
  const box = useRef<HTMLDivElement>(null)
  const line = useRef<SVGPolylineElement>(null)
  const dot = useRef<SVGCircleElement>(null)
  useEffect(() => {
    port.moved = () => {
      const r = box.current!.getBoundingClientRect()
      const y = r.top + r.height / 2
      const bend = Math.max(port.x + 12, Math.min(r.left - 28, port.x + Math.abs(y - port.y) + 12))
      line.current!.setAttribute('points', `${port.x},${port.y} ${bend},${y} ${r.left},${y}`)
      dot.current!.setAttribute('cx', String(port.x))
      dot.current!.setAttribute('cy', String(port.y))
    }
    return () => void (port.moved = () => {})
  }, [])
  return (
    <section className="layer outside" data-shown={shown} inert={!shown} aria-label="Outside the ship">
      <svg className="leader" aria-hidden="true"><polyline ref={line} /><circle ref={dot} r="3" /></svg>
      <div ref={box} className="board">
        <Magnetic
          className="lead"
          data-cursor="Enter"
          onClick={board}
          onPointerEnter={() => point('ship')}
          onPointerLeave={() => point(null)}
          onFocus={(e) => e.currentTarget.matches(':focus-visible') && point('ship')}
          onBlur={() => point(null)}
        >
          Board
        </Magnetic>
      </div>
    </section>
  )
}

/** The first stop: the whole ship, with a name under each room. */
function Overview({ shown }: { shown: boolean }) {
  const { point, go } = useStage.getState()
  const names = useRef<(HTMLButtonElement | null)[]>([])
  useEffect(() => {
    tags.moved = () => tags.at.forEach(({ x, y }, i) => { const el = names.current[i]; if (el) el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)` })
    return () => void (tags.moved = () => {})
  }, [])
  return (
    <section className="layer inside" data-shown={shown} inert={!shown} aria-label="Inside the ship">
      <div className="room-text">
        <h1>Inside the ship</h1>
        <p>Scroll to walk through the rooms, or pick one.</p>
      </div>
      <div className="room-actions"><Magnetic onClick={() => go('ship')}>Outside view</Magnetic></div>
      {ROOMS.map((r, i) => (
        <button key={r.id} ref={(el) => { names.current[i] = el }} type="button" className="tag" onClick={() => walkTo(i + 1)} onPointerEnter={() => point(r.id)} onPointerLeave={() => point(null)} onFocus={() => point(r.id)} onBlur={() => point(null)}>
          <span>{r.name}</span>
        </button>
      ))}
    </section>
  )
}

const number = (n: number) => n.toLocaleString('en')

/** One line per room that comes from my own data. */
function Live({ room }: { room: number }) {
  const { characters, roster, pulls, status } = useRoster()
  if (status !== 'ready') return null
  const mine = characters.filter((c) => roster[c.id]?.owned)
  if (room === 0) return <>No upcoming banners added yet.</>
  if (room === 1) return <>No news yet.</>
  if (room === 2) return characters.length ? <>You own {mine.length} of {characters.length}.</> : <>No characters yet.</>
  const newest = [...mine].sort(byRelease)[0]
  return <>{newest ? `${number(mine.length)} characters, newest ${newest.name}. ` : 'Nobody here yet. '}{number(pulls.jades)} jades and {number(pulls.passes)} passes.</>
}

function Room({ room, shown }: { room: number; shown: boolean }) {
  const { name, line, path, id } = ROOMS[room]
  const { point } = useStage.getState()
  const navigate = useNavigate()
  const fly = (to: string) => () => enter(room, () => void navigate(to))
  const bright = (what: string) => ({ onPointerEnter: () => point(what), onPointerLeave: () => point(null) })
  const enterButton = (to: string, text: ReactNode, what: string = id, label?: string) => (
    <Magnetic className="lead" aria-label={label} onClick={fly(to)} {...bright(what)}>{text}</Magnetic>
  )
  return (
    <section className="layer inside" data-shown={shown} inert={!shown} aria-label={name}>
      <div className="room-text">
        <h1>{name}</h1>
        <p>{line}</p>
        <p className="live"><Live room={room} /></p>
      </div>
      <div className="room-actions">
        {id === 'news' ? <>{enterButton(path, 'Official', 'official')}{enterButton('/news/leaks', 'Leaks', 'leaks')}</> : enterButton(path, 'Enter', id, `Enter: ${name}`)}
      </div>
    </section>
  )
}

export function Home() {
  const place = useStage((s) => s.place)
  const stop = useStage((s) => s.stop)
  const jumping = useStage((s) => s.jumping)
  const flying = useStage((s) => s.flying)
  const inside = place === 'inside' && !jumping

  // the page comes back to the same place along the ship
  useLayoutEffect(() => {
    if (!inside) return
    const root = document.documentElement
    root.style.scrollSnapType = 'none'
    window.scrollTo({ top: view.stop * window.innerHeight, behavior: 'instant' })
    root.style.scrollSnapType = ''
    const follow = () => scrolledTo(Math.min(ROOMS.length, window.scrollY / window.innerHeight))
    window.addEventListener('scroll', follow, { passive: true })
    return () => window.removeEventListener('scroll', follow)
  }, [inside])

  useEffect(() => {
    if (!inside) return
    const key = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const now = useStage.getState().stop
      const to = { ArrowRight: now + 1, ArrowDown: now + 1, PageDown: now + 1, ArrowLeft: now - 1, ArrowUp: now - 1, PageUp: now - 1, Home: 0, End: ROOMS.length }[e.key]
      if (to === undefined) return
      e.preventDefault()
      walkTo(Math.min(ROOMS.length, Math.max(0, to)))
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [inside])

  return (
    <main className="home" data-place={place} data-jumping={jumping}>
      <Outside shown={place === 'ship' && !jumping} />
      <Overview shown={inside && stop === 0} />
      {ROOMS.map((r, i) => <Room key={r.id} room={i} shown={inside && !flying && stop === i + 1} />)}
      {/* the empty screens that give the page its height */}
      {inside && <div className="stops" aria-hidden="true">{[0, ...ROOMS].map((_, i) => <div key={i} />)}</div>}
      <nav className="rail" data-shown={inside && !flying && stop > 0} inert={!inside || flying || stop === 0} aria-label="Rooms">
        {['Whole ship', ...ROOMS.map((r) => r.name)].map((name, i) => (
          <button key={name} type="button" aria-current={i === stop} onClick={() => walkTo(i)}>{name}</button>
        ))}
      </nav>
    </main>
  )
}

/** Home without 3D: the same four links. */
export function PlainHome() {
  return (
    <main className="plain-home">
      <h1>Pull planner</h1>
      <p className="quiet">This browser cannot draw the ship, so here are the rooms as a list.</p>
      <ul>{ROOMS.map((r) => <li key={r.id}><Link to={r.path}>{r.name}<span>{r.line}</span></Link></li>)}</ul>
    </main>
  )
}
