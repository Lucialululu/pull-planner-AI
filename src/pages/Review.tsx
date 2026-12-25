import { Fragment, type ReactNode } from 'react'
import { Link } from 'react-router'
import { changeKey, type Change, type Source } from '../../shared/facts.ts'
import { MODELS } from '../../shared/schema.ts'
import { SourceLink, siteOf } from '../news/SourceLink'
import { date } from '../news/time'
import { UpdateBar } from '../news/UpdateBar'
import { useRoster } from '../roster/store'
import { Select } from '../ui/fields'
import { Page } from './Page'

const LABELS: Record<string, string> = {
  featured: 'Featured', fourStars: 'Also raised', version: 'Version', start: 'Begins', end: 'Ends', collaboration: 'Collaboration',
  name: 'Name', path: 'Path', element: 'Element', rarity: 'Stars', kit: 'Abilities', notes: 'Known',
  title: 'Title', summary: 'Summary', date: 'Date', reliability: 'Reliability', reason: 'Why', outcome: 'Outcome',
}
const KIT = { none: 'Not published', partly: 'Partly published', full: 'Published' } as Record<string, string>
const MODEL_NAMES = { haiku: 'Haiku, lightest on your plan', sonnet: 'Sonnet', opus: 'Opus', fable: 'Fable, heaviest on your plan' }

function show(field: string, v: unknown): ReactNode {
  if (v === null || v === undefined || (Array.isArray(v) && !v.length)) return <span className="quiet">Not known</span>
  if (field === 'start' || field === 'end' || field === 'date') return date(String(v))
  if (field === 'collaboration') return v ? 'Yes' : 'No'
  if (field === 'kit') return KIT[String(v)]
  if (field === 'notes') return <ul>{(v as { text: string }[]).map((n) => <li key={n.text}>{n.text}</li>)}</ul>
  if (Array.isArray(v)) return v.join(', ')
  if (field === 'reliability' || field === 'outcome') return String(v)[0].toUpperCase() + String(v).slice(1)
  return String(v)
}
const eq = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

function title(c: Change, value: Change['value']) {
  const what = c.type === 'banner' ? 'banner' : c.type === 'character' ? 'character' : (value as { kind?: string } | null)?.kind === 'leak' ? 'leak' : 'announcement'
  const name = !value ? c.id : 'featured' in value ? `${value.featured.join(', ')}${value.kind === 'lightCone' ? ', light cone' : ''}` : 'name' in value ? value.name : value.title
  return { what, name }
}

/** One proposal: every field that is new or different, the old value next to it, and where it was read. */
function Proposal({ change: c }: { change: Change }) {
  const old = useRoster((s) => s.facts[c.type][c.id]) as Record<string, unknown> | undefined
  const { answer } = useRoster.getState()
  const value = c.value as Record<string, unknown> | null
  const { what, name } = title(c, c.value ?? (old as Change['value']) ?? null)
  // a new entry shows only what is filled in, and does not repeat its name from the heading
  const empty = (v: unknown) => v === null || v === false || v === 'open' || (Array.isArray(v) && !v.length)
  const heading = ['name', 'title', ...(value && 'featured' in value && (value.featured as string[]).length === 1 ? ['featured'] : [])]
  const fields = value ? Object.keys(LABELS).filter((f) => f in value && (old ? !eq(value[f], old[f]) : !empty(value[f]) && !heading.includes(f))) : []
  const from = (f: string): { url: string; name: string }[] => {
    if (c.type === 'news') return f === 'outcome' && value?.outcomeUrl ? [{ url: String(value.outcomeUrl), name: siteOf(String(value.outcomeUrl)) }] : f === 'reason' || f === 'reliability' ? [] : [{ url: String(value?.url), name: String(value?.source) }]
    if (f === 'notes') return [...new Set((value?.notes as { url: string }[]).map((n) => n.url))].map((url) => ({ url, name: siteOf(url) }))
    const all = (value?.sources ?? []) as Source[]
    const own = all.filter((s) => s.facts.includes(f))
    return own.length ? own : all.slice(0, 1)
  }
  const only = value && !fields.length
  return (
    <li className="proposal" data-leak={what === 'leak'} aria-label={`${name}, ${what}`}>
      <header>
        <p className="quiet">{!c.value ? `Remove ${what}` : old ? `Changed ${what}` : `New ${what}`}</p>
        <h3>{name}</h3>
        {c.why && !/^new (leak|banner|character|news)\.?$/i.test(c.why) && <p className="quiet">{c.why}</p>}
        <div className="answers">
          <button type="button" className="box-button cut" onClick={() => void answer([c], [])}>Accept</button>
          <button type="button" className="text-button" onClick={() => void answer([], [c])}>Reject</button>
        </div>
      </header>
      {only && <p className="quiet">Only its sources change.</p>}
      {fields.length > 0 && (
        <table data-old={!!old}>
          <thead><tr><th scope="col"><span className="unseen">Field</span></th>{old && <th scope="col">Now</th>}<th scope="col">{old ? 'Proposed' : <span className="unseen">Proposed</span>}</th><th scope="col">Read at</th></tr></thead>
          <tbody>
            {fields.map((f) => (
              <tr key={f}>
                <th scope="row">{LABELS[f]}</th>
                {old && <td className="was">{show(f, old[f])}</td>}
                <td>{show(f, value![f])}</td>
                <td>{from(f).map((s, i) => <Fragment key={s.url}>{i > 0 && ', '}<SourceLink url={s.url} name={s.name} /></Fragment>)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </li>
  )
}

export function Review() {
  const { review, settings, job } = useRoster()
  const { answer, setSettings } = useRoster.getState()
  const isLeak = (c: Change) => c.type === 'news' && c.value?.kind === 'leak'
  const groups = [['Banners and characters', review?.changes.filter((c) => c.type !== 'news')], ['Announcements', review?.changes.filter((c) => c.type === 'news' && !isLeak(c))], ['Leaks', review?.changes.filter(isLeak)]] as const
  return (
    <Page title="Update data" note={review ? 'Nothing is saved until you accept it.' : 'Claude looks for banners, news and leaks on the web, with your own Claude plan.'} tool={review ? undefined : <UpdateBar />} plain>
      {review ? (
        <>
          {groups.map(([name, list]) => !!list?.length && (
            <section key={name} className="proposals">
              <header><h2>{name}</h2>{list.length > 1 && <button type="button" className="box-button cut lead" onClick={() => void answer(list, [])}>Accept all {list.length}</button>}{list.length > 1 && <button type="button" className="text-button" onClick={() => void answer([], list)}>Reject all</button>}</header>
              <ul>{list.map((c) => <Proposal key={changeKey(c)} change={c} />)}</ul>
            </section>
          ))}
          {review.refused.length > 0 && (
            <section className="refused">
              <h2>Not good enough</h2>
              <p className="quiet">Claude proposed these too, but they did not pass the checks.</p>
              <ul>{review.refused.map((r, i) => <li key={i}>{r.what}. <span className="quiet">{r.why}</span></li>)}</ul>
              {!review.changes.length && <button type="button" className="box-button cut" onClick={() => void answer([], [], true)}>Done</button>}
            </section>
          )}
        </>
      ) : (
        <div className="about-update">
          <div>
            <h2>Model</h2>
            <p className="quiet">Sonnet is a good balance. A heavier one uses more of your plan.</p>
            <Select label="Model" value={settings.model} options={MODELS.map((m) => [m, MODEL_NAMES[m]] as const)} onChange={(m) => void setSettings({ model: m as (typeof MODELS)[number] })} />
          </div>
          <div>
            <h2>What it can do</h2>
            <p className="quiet">Search and read the web, and nothing else. It is told what is saved about banners and news, but nothing about your characters or your pulls.</p>
            {job.state === 'idle' && <p><Link to="/upcoming">Back to Upcoming</Link></p>}
          </div>
        </div>
      )}
    </Page>
  )
}
