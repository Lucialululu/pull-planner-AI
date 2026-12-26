import { useCallback, useState, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { Viewer } from '../roster/Viewer'
import { useRoster } from '../roster/store'

/**
 * Heading, content and the view of one character, which has its own address under
 * the page; `people` are the ones in the grid behind it. A plain page has no such
 * view and works without the game data; `tool` stands beside the heading.
 */
export function Page({ title, note, base = '/', people = [], tool, plain = false, children }: { title: string; note: ReactNode; base?: string; people?: string[]; tool?: ReactNode; plain?: boolean; children: ReactNode }) {
  const { status, data, characters, load } = useRoster()
  const { id } = useParams()
  const known = (who: string) => characters.some((c) => c.id === who)
  const close = useClose(base)
  const go = useNavigate()
  const move = useCallback((to: string) => void go(`${base}/${to}`, { preventScrollReset: true, replace: true }), [go, base])
  // it stays a moment longer than its address, to go back into its card
  const [open, setOpen] = useState(id)
  if (id && id !== open) setOpen(id)
  const gone = useCallback(() => {
    setOpen(undefined)
    document.getElementById(`card-${open}`)?.focus({ preventScroll: true })
  }, [open])
  return (
    <main className="page">
      <header className="page-head">
        <div>
          <h1>{title}</h1>
          {status === 'ready' && (data || plain) && <p className="quiet">{note}</p>}
        </div>
        {status === 'ready' && tool}
        <hr />
      </header>
      {status === 'offline' ? (
        <div className="empty"><h2>The server is not answering</h2><p>Start it with <code>npm start</code>, then try again.</p><button type="button" className="box-button cut" onClick={() => void load()}>Try again</button></div>
      ) : status === 'ready' && !data && !plain ? (
        <div className="empty"><h2>No characters yet</h2><p>Run <code>npm run sync</code> once to download the character data and art. Then restart the app.</p></div>
      ) : status === 'ready' && !plain && id && !known(id) ? (
        <div className="empty"><h2>There is no such character</h2><p><Link to={base}>Show everyone</Link></p></div>
      ) : status === 'ready' ? children : null}
      {open && !plain && status === 'ready' && data && known(open) && <Viewer id={open} people={people} leaving={!id} onGo={move} onClose={close} onGone={gone} />}
    </main>
  )
}

export function useOpen(base: string) {
  const go = useNavigate()
  const { id: open } = useParams()
  return useCallback((id: string) => void go(id === open ? base : `${base}/${id}`, { preventScrollReset: true, replace: !!open }), [go, base, open])
}
function useClose(base: string) {
  const go = useNavigate()
  return useCallback(() => void go(base, { preventScrollReset: true, replace: true }), [go, base])
}
