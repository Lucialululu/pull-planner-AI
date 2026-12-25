import type { ReactNode } from 'react'
import { NavLink } from 'react-router'

/** The pages of the next phase: they have their address and their heading, and say plainly that they are empty. */
function Later({ title, note, children }: { title: string; note: string; children: ReactNode }) {
  return (
    <main className="page">
      <header className="page-head">
        <h1>{title}</h1>
        <p className="quiet">{note}</p>
        <hr />
      </header>
      {children}
    </main>
  )
}

export function Upcoming() {
  return (
    <Later title="Upcoming" note="Announced characters and reruns.">
      <div className="empty"><h2>No banners yet</h2><p>Announced banners will be listed here with their dates and a countdown.</p></div>
    </Later>
  )
}

export function News({ kind }: { kind: 'official' | 'leaks' }) {
  const official = kind === 'official'
  return (
    <Later title="News" note={official ? 'Announced by the makers of the game.' : 'Not announced. Any of this can change or turn out wrong.'}>
      <nav className="tabs" aria-label="News"><NavLink to="/news/official">Official</NavLink><NavLink to="/news/leaks">Leaks</NavLink></nav>
      <div className="empty">
        <h2>{official ? 'No announcements yet' : 'No leaks yet'}</h2>
        <p>{official ? 'Each announcement will link to its source.' : 'Each leak will show its source, its date and how reliable it seems.'}</p>
      </div>
    </Later>
  )
}
