import { useCallback, type ReactNode } from 'react'
import { useNavigate, useParams } from 'react-router'
import { Panel } from '../roster/Panel'
import { useRoster } from '../roster/store'

/**
 * Heading, content and the character panel, which has its own address under the
 * page. A plain page has no panel and works without the game data; `tool` stands
 * beside the heading.
 */
export function Page({ title, note, base = '/', tool, plain = false, children }: { title: string; note: ReactNode; base?: string; tool?: ReactNode; plain?: boolean; children: ReactNode }) {
  const { status, data, load } = useRoster()
  const { id } = useParams()
  const close = useClose(base)
  return (
    <main className="page" data-panel={!!id}>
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
      ) : status === 'ready' ? children : null}
      {id && !plain && status === 'ready' && <Panel id={id} onClose={close} />}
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
  const { id } = useParams()
  return useCallback(() => {
    void go(base, { preventScrollReset: true, replace: true })
    document.getElementById(`card-${id}`)?.focus({ preventScroll: true })
  }, [go, base, id])
}
