import { useEffect, useRef } from 'react'
import { Link } from 'react-router'
import { left, useNow } from '../news/time'
import { names, phases } from '../news/upcoming'
import { useRoster } from '../roster/store'
import { names as places } from '../scene/Deck'
import { port } from '../scene/ship/Ship'
import { SPOTS, type SpotId } from '../state/spots'
import { board, goOutside, useStage } from '../state/stage'
import { Magnetic } from '../ui/Magnetic'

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

/** The control room fills the window. The name of a place appears over it while the mouse or the keyboard points at it; without a mouse all of them stay. */
function Inside({ shown }: { shown: boolean }) {
  const { point } = useStage.getState()
  const here = useStage((s) => s.settled)
  const hover = useStage((s) => s.hover)
  const box = useRef<HTMLElement>(null)
  useEffect(() => {
    const all = [...box.current!.querySelectorAll<HTMLElement>('.name')]
    places.moved = () => {
      for (const a of all) {
        const { x, y } = places.at[a.dataset.spot as SpotId]
        a.style.translate = `${x.toFixed(1)}px ${y.toFixed(1)}px`
      }
    }
    places.moved()
    return () => void (places.moved = () => {})
  }, [])
  return (
    <section ref={box} className="layer inside" data-shown={shown} data-here={here} inert={!shown} aria-label="Control room">
      {SPOTS.map((s) => (
        <Link key={s.id} to={s.path} className="name" data-spot={s.id} data-on={hover === s.id} onFocus={(e) => e.currentTarget.matches(':focus-visible') && point(s.id)} onBlur={() => point(null)}><span>{s.name}</span></Link>
      ))}
      <button type="button" className="outside-view text-button" data-here={here} onClick={() => { window.scrollTo({ top: 0 }); goOutside() }}>Outside view</button>
    </section>
  )
}

/** Below the control room: one card per page. */
const CARDS = [
  { name: 'Upcoming', line: 'Characters and banners that are on their way.', path: '/upcoming' },
  { name: 'News', line: 'Announcements on one side, leaks on the other.', path: '/news/official' },
  { name: 'All characters', line: 'Everyone you can play, mine in colour.', path: '/characters' },
  { name: 'My characters', line: 'Who I own, and what I have saved for the next one.', path: '/mine' },
]

const number = (n: number) => n.toLocaleString('en')

/** One line per page that comes from my own data. */
function Live({ card }: { card: number }) {
  const all = useRoster()
  const { characters, roster, pulls, status, facts } = all
  const now = useNow()
  if (status !== 'ready') return null
  const mine = characters.filter((c) => roster[c.id]?.owned)
  if (card === 0) {
    const [first, ...more] = phases(all, now)
    // what comes next matters more than what runs already, once its date is known
    const p = more.find((x) => x.state === 'next') ?? first
    if (!p) return <>No upcoming banners added yet.</>
    const who = names(p.people.length ? p.people.map((x) => x.name) : p.lightCones)
    return <>{who}{p.state === 'now' ? (p.end ? `, ${left(p.end, 'end', now)} left` : ', on now') : p.start ? `, in ${left(p.start, 'start', now)}` : ', no date yet'}.</>
  }
  if (card === 1) return <>{Object.values(facts.news).filter((n) => n.kind === 'official').sort((a, b) => b.date.localeCompare(a.date))[0]?.title ?? 'No news yet'}.</>
  if (card === 2) return characters.length ? <>You own {mine.length} of {characters.length}.</> : <>No characters yet.</>
  return <>{mine.length ? `${number(mine.length)} characters` : 'Nobody here yet'}, {number(pulls.jades)} jades and {number(pulls.passes)} passes.</>
}

export function Home({ drawn }: { drawn: boolean }) {
  const place = useStage((s) => s.place)
  const jumping = useStage((s) => s.jumping)
  const inside = place === 'inside' && !jumping
  return (
    <main className="home" data-inside={inside || !drawn}>
      {drawn && <h1 className="unseen">Home</h1>}
      {drawn && <Outside shown={place === 'ship' && !jumping} />}
      {drawn && <Inside shown={inside} />}
      <div className="under" inert={!inside && drawn}>
        {!drawn && <header className="page-head"><div><h1>Pull planner</h1><p className="quiet">This browser cannot draw the ship. Everything else works.</p></div><hr /></header>}
        <ul className="ways">
          {CARDS.map((s, i) => (
            <li key={s.path}><Link to={s.path}><h2>{s.name}</h2><p className="quiet">{s.line}</p><p><Live card={i} /></p></Link></li>
          ))}
        </ul>
      </div>
    </main>
  )
}
