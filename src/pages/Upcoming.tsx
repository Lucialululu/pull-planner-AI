import { Link, useParams } from 'react-router'
import { isExact, isOfficial, slug } from '../../shared/facts.ts'
import { SourceLink, siteOf } from '../news/SourceLink'
import { date, left, useNow } from '../news/time'
import { UpdateBar } from '../news/UpdateBar'
import { isRerun, names, person, phases, undated, type Person, type Phase } from '../news/upcoming'
import { Placeholder, useDrop } from '../roster/Card'
import { entryOf, useRoster } from '../roster/store'
import { Remove } from '../ui/Remove'
import { Page } from './Page'

/** What I have of someone, in a few words. */
function useMine() {
  const roster = useRoster((s) => s.roster)
  return (p: Person) => {
    const e = p.character && entryOf(roster, p.character.id)
    return e?.owned ? `Yours at E${e.eidolon}${e.signature ? ' with signature' : ''}` : null
  }
}

function People({ people, version }: { people: Person[]; version: string | null }) {
  const mine = useMine()
  // one or two get large square frames that show the whole picture
  const few = people.length < 3
  return (
    <ul className="people" data-few={few}>
      {people.map((p) => (
        <li key={p.id} className="card" data-owned="true">
          <Link to={`/upcoming/${p.id}`} data-cursor="Open">
            <span className="frame">
              <span className="art">{p.art ? <img src={few ? p.art.full : p.art.card} alt="" loading="lazy" decoding="async" draggable={false} /> : <Placeholder name={p.name} />}</span>
              {few ? <svg viewBox="0 0 400 400" aria-hidden="true"><path d="M20 .6 H399.4 V380 L380 399.4 H.6 V20 Z" /></svg> : <svg viewBox="0 0 200 250" aria-hidden="true"><path d="M16 .6 H199.4 V234 L184 249.4 H.6 V16 Z" /></svg>}
            </span>
            <span className="card-name">{p.name}</span>
            <span className="card-kind">{[p.path, p.element].filter(Boolean).join(', ') || 'Nothing published yet'}</span>
            <span className="card-mine">{mine(p) ?? (isRerun(p, version) ? 'Rerun' : 'New')}</span>
          </Link>
        </li>
      ))}
    </ul>
  )
}

/** Everything that runs at the same time, with one countdown. */
function PhaseBlock({ phase: p, now, title }: { phase: Phase; now: number; title: string }) {
  const goal = p.state === 'now' ? p.end : p.start
  return (
    <section className="phase" data-state={p.state}>
      <header>
        <h2>{title}</h2>
        {goal ? <p className="countdown"><span className="quiet">{p.state === 'now' ? 'Ends in' : 'Begins in'}</span> {left(goal, p.state === 'now' ? 'end' : 'start', now)}</p>
          : <p className="countdown"><span className="quiet">{p.state === 'now' ? 'No end date yet' : 'No date yet'}</span></p>}
        <dl>
          {p.start && <><dt>{p.state === 'now' ? 'Since' : 'From'}</dt><dd>{date(p.start)}</dd></>}
          {p.end && <><dt>Until</dt><dd>{date(p.end)}</dd></>}
          {p.version && <><dt>Version</dt><dd>{p.version}{p.collaboration && ', collaboration'}</dd></>}
          {p.lightCones.length > 0 && <><dt>Light cones</dt><dd>{names(p.lightCones)}</dd></>}
        </dl>
      </header>
      {p.people.length > 0 && <People people={p.people} version={p.version} />}
    </section>
  )
}

export function Upcoming() {
  const from = useRoster()
  const now = useNow()
  const all = phases(from, now)
  const waiting = undated(from)
  const first = all.findIndex((p) => p.state === 'next')
  return (
    <Page title="Upcoming" note="What runs now and what is officially announced, for the European server." tool={<UpdateBar />} plain>
      {all.map((p, i) => <PhaseBlock key={p.key} phase={p} now={now} title={p.state === 'now' ? 'On now' : i === first ? 'Next' : p.state === 'next' ? 'After that' : 'Announced'} />)}
      {waiting.length > 0 && (
        <section className="phase">
          <header><h2>Announced</h2><p className="countdown"><span className="quiet">No banner yet</span></p></header>
          <People people={waiting} version={null} />
        </section>
      )}
      {!all.length && !waiting.length && (
        <div className="empty"><h2>No banners yet</h2><p>Update data lets Claude look up the announced banners, with your own Claude plan. You see everything it finds before anything is saved.</p></div>
      )}
    </Page>
  )
}

const KIT = { none: 'Their abilities have not been published yet.', partly: 'Only part of their abilities has been published.', full: 'Their abilities have been published.' }

/** What is officially known about one character. */
export function Coming() {
  const { id = '' } = useParams()
  const from = useRoster()
  const now = useNow()
  const drop = useDrop(id)
  const mine = useMine()
  const p = from.status === 'ready' ? person(from, id) : null
  if (from.status === 'ready' && !p) return <main className="page"><div className="empty"><h1>Nothing is announced about them</h1><p><Link to="/upcoming">Back to Upcoming</Link></p></div></main>
  if (!p) return <Page title="Upcoming" note="" plain>{null}</Page>
  const { character: c, announced: a } = p
  const banners = Object.entries(from.facts.banner).filter(([, b]) => p.banners.includes(b))
  const cones = (b: (typeof p.banners)[number]) => Object.values(from.facts.banner).filter((x) => x.kind === 'lightCone' && x.start === b.start && x.end === b.end).flatMap((x) => x.featured)
  const sources = [...new Map([...(a?.sources ?? []), ...p.banners.flatMap((b) => b.sources)].map((s) => [s.url, s])).values()]
  const canAdd = !!a && !c?.art
  return (
    <main className="page coming" data-drop={canAdd && drop.over} {...(canAdd ? drop.handlers : {})}>
      <div className="coming-art">{p.art ? <img src={p.art.full} alt={`${p.name}, splash art`} draggable={false} /> : <Placeholder name={p.name} />}</div>
      <div className="coming-text">
        <p><Link to="/upcoming" className="text-button">All upcoming</Link></p>
        <h1>{p.name}</h1>
        <p className="quiet">{[p.path, p.element, p.rarity && `${p.rarity} stars`].filter(Boolean).join(', ') || 'Path and element are not announced yet.'}</p>
        {c && <p>{mine(p) ?? 'Not yours yet'}. <Link to={`/characters/${c.id}`}>Open in All characters</Link></p>}

        {banners.map(([key, b]) => {
          const running = phases({ ...from, facts: { ...from.facts, banner: { [key]: b } } }, now)[0]
          return (
            <section key={key}>
              <h2>{running?.state === 'now' ? 'On now' : running ? 'Banner' : 'Past banner'}{b.version && ` in version ${b.version}`}</h2>
              {running && (running.state === 'now' ? b.end : b.start) && <p className="countdown"><span className="quiet">{running.state === 'now' ? 'Ends in' : 'Begins in'}</span> {left((running.state === 'now' ? b.end : b.start)!, running.state === 'now' ? 'end' : 'start', now)}</p>}
              <p>{b.start ? `${date(b.start)}${b.end ? ` to ${date(b.end)}` : ''}` : 'No date yet'}{(b.start && isExact(b.start)) || (b.end && isExact(b.end)) ? ', in the time of this computer' : ''}.{b.collaboration && ' A collaboration with another game.'}</p>
              {cones(b).length > 0 && <p className="quiet">Light cones at the same time: {names(cones(b))}.</p>}
              {b.fourStars.length > 0 && <p className="quiet">Also raised: {names(b.fourStars)}.</p>}
              <Remove what="this banner" onRemove={() => void from.removeFact('banner', key)} />
            </section>
          )
        })}
        {a && (
          <section>
            <h2>What is known</h2>
            {a.notes.length > 0 && <ul className="known">{a.notes.map((n) => <li key={n.text}>{n.text} <SourceLink url={n.url} name={siteOf(n.url)} /></li>)}</ul>}
            {!c && <p className="quiet">{KIT[a.kit]}</p>}
          </section>
        )}
        <section>
          <h2>Sources</h2>
          <ul className="known">{sources.map((s) => <li key={s.url}><SourceLink url={s.url} name={s.name} />{s.date && <span className="quiet">, {date(s.date)}</span>}</li>)}</ul>
          {!sources.some((s) => isOfficial(s.url)) && <p className="quiet">Read second hand: none of these pages is by the makers of the game.</p>}
        </section>
        {canAdd && (
          <div className="own-art">
            <p className="quiet">{p.art ? 'You added this picture yourself.' : 'There is no splash art yet. Drop a picture here, or choose one.'}</p>
            <label className="text-button">{p.art ? 'Choose another' : 'Choose a picture'}<input type="file" accept="image/*" className="unseen" onChange={(e) => { const f = e.target.files?.[0]; if (f) void from.addArt(id, f); e.target.value = '' }} /></label>
            {p.art && <button type="button" className="text-button" onClick={() => void from.removeArt(id)}>Remove it</button>}
          </div>
        )}
        {a && !p.banners.length && id === slug(a.name) && <Remove what={p.name} onRemove={() => void from.removeFact('character', id)} />}
      </div>
    </main>
  )
}
