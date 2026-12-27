import { Link, useParams } from 'react-router'
import { Advice } from '../advice/Advice'
import { Reliability } from '../news/Reliability'
import { SourceLink } from '../news/SourceLink'
import { date } from '../news/time'
import { UpdateBar } from '../news/UpdateBar'
import { useRoster } from '../roster/store'
import { Remove } from '../ui/Remove'
import { Tab, Tabs } from '../ui/Tabs'
import { Page } from './Page'

export function News({ kind }: { kind: 'official' | 'leaks' }) {
  const { facts, removeFact } = useRoster()
  const official = kind === 'official'
  const list = Object.entries(facts.news).filter(([, n]) => (n.kind === 'official') === official).sort(([, a], [, b]) => b.date.localeCompare(a.date))
  return (
    <Page title="News" note={official ? 'Announced by the makers of the game.' : 'Not announced. Any of this can change or turn out wrong.'} tool={<UpdateBar />} plain>
      <Tabs label="News" tabs={[['/news/official', 'Official'], ['/news/leaks', 'Leaks']]} />
      <Tab key={kind} group="news" at={official ? 0 : 1}>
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
                <p className="foot"><SourceLink url={n.url} name={n.source} />{n.outcome === 'open' && <Link to={`/news/leaks/${id}`}>What it would mean for me</Link>}<Remove what={n.title} short={official ? 'this announcement' : 'this leak'} note={`“${n.title}”\nUpdate data may find it again.`} onRemove={() => void removeFact('news', id)} /></p>
              </div>
            </li>
          ))}
        </ol>
      </Tab>
    </Page>
  )
}

/** One leak on a page of its own, with speculative advice. */
export function Leak() {
  const { id = '' } = useParams()
  const { status, facts } = useRoster()
  const n = facts.news[id] as (typeof facts.news)[string] | undefined
  if (status !== 'ready') return <Page title="Leaks" note="" plain>{null}</Page>
  if (n?.kind !== 'leak') return <main className="page"><div className="empty"><h1>This leak is gone</h1><p><Link to="/news/leaks">Back to the leaks</Link></p></div></main>
  return (
    <main className="page leak">
      <p><Link to="/news/leaks" className="text-button">All leaks</Link></p>
      <p className="speculative">Speculative</p>
      <h1>{n.title}</h1>
      <p>{n.summary}</p>
      {n.reliability && <p className="belief"><Reliability level={n.reliability} /><span className="quiet">{n.reason}</span></p>}
      <p className="quiet"><SourceLink url={n.url} name={n.source} />, {date(n.date)}. Nothing here is announced.</p>
      <Advice subject={{ type: 'leak', id }} art={null} />
    </main>
  )
}
