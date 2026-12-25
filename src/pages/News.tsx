import { NavLink } from 'react-router'
import { SourceLink } from '../news/SourceLink'
import { date } from '../news/time'
import { UpdateBar } from '../news/UpdateBar'
import { useRoster } from '../roster/store'
import { Remove } from '../ui/Remove'
import { Page } from './Page'

const LEVEL = { low: ['Low', 1], medium: ['Medium', 2], high: ['High', 3] } as const

/** How much to believe a leak: up to three bars and a word. */
export function Reliability({ level }: { level: keyof typeof LEVEL }) {
  const [word, n] = LEVEL[level]
  return <span className="reliability"><span aria-hidden="true">{[1, 2, 3].map((i) => <i key={i} data-on={i <= n} />)}</span>{word} reliability</span>
}

export function News({ kind }: { kind: 'official' | 'leaks' }) {
  const { facts, removeFact } = useRoster()
  const official = kind === 'official'
  const list = Object.entries(facts.news).filter(([, n]) => (n.kind === 'official') === official).sort(([, a], [, b]) => b.date.localeCompare(a.date))
  return (
    <Page title="News" note={official ? 'Announced by the makers of the game.' : 'Not announced. Any of this can change or turn out wrong.'} tool={<UpdateBar />} plain>
      <nav className="tabs" aria-label="News"><NavLink to="/news/official">Official</NavLink><NavLink to="/news/leaks">Leaks</NavLink></nav>
      {!list.length && (
        <div className="empty">
          <h2>{official ? 'No announcements yet' : 'No leaks yet'}</h2>
          <p>{official ? 'Update data lets Claude look for them. Each one links to its source.' : 'Update data lets Claude look for them. Each one shows its source, its date and how reliable it seems.'}</p>
        </div>
      )}
      <ol className={official ? 'announcements' : 'leaks'}>
        {list.map(([id, n]) => (
          <li key={id} data-outcome={n.outcome}>
            <p className="when quiet"><time dateTime={n.date}>{date(n.date)}</time></p>
            <div>
              {n.outcome && n.outcome !== 'open' && n.outcomeUrl && <p className="outcome">{n.outcome === 'confirmed' ? 'Confirmed.' : 'Turned out wrong.'} <SourceLink url={n.outcomeUrl} name="See the announcement" /></p>}
              <h2>{n.title}</h2>
              <p>{n.summary}</p>
              {n.reliability && <p className="belief"><Reliability level={n.reliability} /><span className="quiet">{n.reason}</span></p>}
              <p className="foot"><SourceLink url={n.url} name={n.source} /><Remove what={n.title} onRemove={() => void removeFact('news', id)} /></p>
            </div>
          </li>
        ))}
      </ol>
    </Page>
  )
}
