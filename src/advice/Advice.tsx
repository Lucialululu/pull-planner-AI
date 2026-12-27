import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { verdictFor, type Look, type Opinion, type Option, type Saved, type Subject } from '../../shared/advice.ts'
import { RATE_SOURCES, RATES } from '../../shared/rates.ts'
import { MODELS, type Art } from '../../shared/schema.ts'
import { Reliability } from '../news/Reliability'
import { ago, date, useNow } from '../news/time'
import { Running } from '../news/UpdateBar'
import { names } from '../news/upcoming'
import { MODEL_NAMES } from '../news/models'
import { Face } from '../roster/Card'
import { artOf, send, useRoster } from '../roster/store'
import { Select, Switch } from '../ui/fields'
import { Remove } from '../ui/Remove'
import { CHANGED, EFFECT, many, percent, VERDICT } from './words'

function OddsTable({ options }: { options: Option[] }) {
  return (
    <div className="odds">
      <table>
        <thead><tr><th scope="col">Option</th><th scope="col">Chance now</th><th scope="col">By the end</th><th scope="col">Usually costs</th><th scope="col">At most</th></tr></thead>
        <tbody>
          {options.map((o) => o.pulls && o.chance && o.budget && (
            <tr key={o.id}>
              <th scope="row">{o.name}</th>
              <td><b>{percent(o.chance.now)}</b><span className="quiet">{many(o.budget.now)}</span></td>
              <td><b>{percent(o.chance.then)}</b><span className="quiet">{many(o.budget.then)}</span></td>
              <td><b>{o.pulls.typical}</b><span className="quiet">rarely over {o.pulls.likely}</span></td>
              <td><b>{o.pulls.worst}</b></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function Odds({ look: { options, own } }: { look: Look }) {
  const notes = [...new Set(options.slice(0, own).flatMap((o) => o.notes))]
  const others = options.slice(own).filter((o) => o.pulls)
  return (
    <>
      <OddsTable options={options.slice(0, own)} />
      {notes.map((n) => <p key={n} className="quiet">{n}</p>)}
      {others.length > 0 && <details className="how"><summary>More of characters you own, on a banner now or soon</summary><OddsTable options={others} /></details>}
      <details className="how">
        <summary>How this is calculated</summary>
        <p>From your pity, guarantee, jades and passes, with {RATES.jadesPerPass} jades a pull. “By the end” adds your jades per version until the banner closes. Half of all tries need no more than what it usually costs, and nine of ten stay under the “rarely over” number. Pulls you get back as starlight are not counted, so it is a little careful.</p>
        <p>The chances, the guarantees and which banners share pity are published. The rise before the guarantee, from pull {RATES.character.soft.from} for characters and {RATES.lightCone.soft.from} for light cones, is only measured by players. With it our numbers meet the published averages.</p>
        <ul className="known">{RATE_SOURCES.map((s) => <li key={s.url}><a className="source" href={s.url} target="_blank" rel="noreferrer">{s.name}</a><span className="quiet">{s.url.includes('hoyolab') ? ', by the makers of the game' : ''}: {s.says}.</span></li>)}</ul>
        <p className="quiet">Read on {date(RATES.read)}.</p>
      </details>
    </>
  )
}

/** Four small portraits; whoever is missing is grey, as in the grid of characters. */
function TeamView({ team, target }: { team: Opinion['teams'][number]; target: { id: string; art: Art | null } }) {
  const { characters, settings } = useRoster()
  const missing = team.members.filter((m) => !m.owned).map((m) => m.name)
  return (
    <li>
      <h4>{team.name}{team.premium && <span className="premium">Premium</span>}</h4>
      <ul className="members">
        {team.members.map((m) => {
          const c = characters.find((x) => x.id === m.id)
          const art = c ? artOf(c, settings) : m.id === target.id ? target.art : null
          return (
            <li key={m.id} className="card" data-owned={m.owned}>
              <span className="frame"><span className="art"><Face src={art?.card} name={m.name} /></span></span>
              <span className="member">{m.name.replace(' •', '\u00a0•')}</span>
              <span className="quiet">{m.owned ? 'Yours' : 'Missing'}</span>
            </li>
          )
        })}
      </ul>
      {team.note && <p>{team.note}</p>}
      {!missing.length && <p className="quiet">You could play this now.</p>}
      {team.members.every((m) => m.id !== 'leaked') && <Keep team={team} />}
    </li>
  )
}

/** Puts a suggested team among my own. */
function Keep({ team }: { team: Opinion['teams'][number] }) {
  const teams = useRoster((s) => s.teams)
  const members = team.members.map((m) => m.id)
  const there = teams.some((t) => t.members.length === members.length && members.every((id) => t.members.includes(id)))
  if (there) return <p className="quiet">In <Link to="/mine/teams">my teams</Link>.</p>
  return <button type="button" className="text-button" onClick={() => void useRoster.getState().addTeam({ name: team.name.slice(0, 60), premium: team.premium, members })}>Add to my teams</button>
}

function Result({ saved: s, target, speculative, onLike, onRemove }: { saved: Saved; target: { id: string; art: Art | null }; speculative: boolean; onLike: (like: boolean) => void; onRemove: () => void }) {
  const o = s.opinion
  const now = useNow()
  return (
    <article className="opinion">
      {speculative && <p className="speculative">Speculative</p>}
      <p className="verdict">{VERDICT[verdictFor(o.verdict, s.like)]}</p>
      <p className="best"><span className="quiet">Best option</span> {s.options.find((x) => x.id === o.best)?.name}</p>
      <dl className="marks">
        <div><dt>Gain for your account</dt><dd><span className="score" aria-hidden="true"><i style={{ width: `${o.score}%` }} /></span>{o.score} of 100</dd></div>
        <div><dt>Confidence</dt><dd><Reliability level={o.confidence} word="" /></dd></div>
      </dl>
      {s.changed.length > 0 && <p className="stale">Out of date: {names(s.changed.map((c) => CHANGED[c]))} changed since then. Analyse again for a fresh answer.</p>}
      <p className="lead-text">{o.summary}</p>
      <Switch checked={s.like} onChange={onLike}>I just like them <span className="quiet">(changes the verdict, not the rest)</span></Switch>

      <h3>Why</h3>
      <ol className="reasons">{o.reasons.map((r) => <li key={r.text}><p>{r.text}</p>{r.mine.length > 0 && <p className="quiet">Depends on {names(r.mine.map((m) => m.name))}.</p>}</li>)}</ol>
      {o.myTeams.length > 0 && (
        <>
          <h3>For the teams I built</h3>
          <ul className="known">
            {o.myTeams.map((t) => (
              <li key={t.name}>
                <b>{t.name}</b>{t.premium && <span className="premium">Premium</span>}<br />
                {EFFECT[t.effect]}{t.instead && <>, in place of {t.instead.name}</>}. {t.missing.length > 0 && <span className="quiet">Still missing: {names(t.missing.map((m) => m.name))}. </span>}{t.why}
              </li>
            ))}
          </ul>
        </>
      )}
      {o.teams.length > 0 && <><h3>Teams</h3><ul className="teams">{o.teams.map((t) => <TeamView key={t.name} team={t} target={target} />)}</ul></>}
      {o.overlap.length > 0 && <><h3>Who already does this for you</h3><ul className="known">{o.overlap.map((x) => <li key={x.id}><b>{x.name}.</b> {x.why}</li>)}</ul></>}
      {o.eidolonVsNew && <><h3>Or more of someone you own</h3><p>{o.eidolonVsNew}</p></>}
      {o.noBanner.length > 0 && <><h3>Better, but without a banner for now</h3><ul className="known">{o.noBanner.map((x) => <li key={x.id + x.what}><b>{x.name}, {x.what}.</b> {x.why}</li>)}</ul></>}
      {o.unknowns.length > 0 && <><h3>What is not certain</h3><ul className="known">{o.unknowns.map((x) => <li key={x}>{x}</li>)}</ul></>}
      <p className="foot quiet"><span>Claude {s.model[0].toUpperCase() + s.model.slice(1)}, {ago(s.made, now)}. A reasoned opinion, not a damage simulation.</span><Remove what="this advice" note="It is gone for good. You can ask Claude again at any time." onRemove={onRemove} /></p>
    </article>
  )
}

/** The odds for my account at any time, and Claude's opinion when I ask for it. */
export function Advice({ subject: { type, id }, art }: { subject: Subject; art: Art | null }) {
  const { job, settings } = useRoster()
  const { startAdvice, cancelUpdate, setSettings, savePulls, seen } = useRoster.getState()
  const [look, setLook] = useState<Look | null>(null)
  const [problem, setProblem] = useState('')
  const now = useNow()
  const path = type === 'leak' ? `/news/leaks/${id}` : `/upcoming/${id}`
  const mine = job.state !== 'idle' && job.kind === 'advice' && job.path === path
  const running = job.state === 'running'
  const latest = useRef(0)

  const load = useCallback(async () => {
    const turn = ++latest.current
    try {
      // what was typed a moment ago counts too
      await savePulls()
      const l = await send<Look>('GET', `/api/advice/${type}/${id}`)
      if (turn === latest.current) { setLook(l); setProblem('') }
    } catch (e) {
      if (turn === latest.current) setProblem((e as Error).message)
    }
  }, [type, id, savePulls])
  useEffect(() => {
    if (!running) void load()
  }, [load, running])
  useEffect(() => {
    if (!running) seen(path)
  }, [running, path, seen])
  useEffect(() => {
    const back = () => void load()
    window.addEventListener('focus', back)
    return () => window.removeEventListener('focus', back)
  }, [load])

  const change = async (method: string, key: number, body?: unknown) => {
    await send(method, `/api/saved/${key}`, body).catch((e) => setProblem((e as Error).message))
    await load()
  }
  if (!look) return problem ? <section className="advice"><h2>For my account</h2><p role="alert">{problem}</p></section> : null
  const [first, ...older] = look.saved
  const target = { id: type === 'leak' ? 'leaked' : id, art }
  const result = (s: Saved) => <Result key={s.key} saved={s} target={target} speculative={type === 'leak'} onLike={(like) => void change('PATCH', s.key, { like })} onRemove={() => void change('DELETE', s.key)} />
  return (
    <section className="advice" id="advice">
      <h2>For my account</h2>
      <Odds look={look} />
      <p><Link to="/mine">Change my pulls</Link></p>
      <div className="ask">
        {mine && job.state === 'running' ? <Running step={job.step} started={job.started} usual="usually a minute or two" onCancel={() => void cancelUpdate()} />
          : look.problem ? <p>{look.problem}</p>
          : (
            <>
              <button type="button" className="box-button cut lead" disabled={running} onClick={() => void startAdvice(type, id)}>{first ? 'Analyse again' : type === 'leak' ? 'Analyse this leak' : 'Analyse for my account'}</button>
              <Select label="Model" value={settings.model} options={MODELS.map((m) => [m, MODEL_NAMES[m]] as const)} onChange={(m) => void setSettings({ model: m as (typeof MODELS)[number] })} />
              {running ? <p className="quiet">Claude is busy with something else right now.</p>
                : mine && job.state === 'failed' ? <p role="alert">{job.message}</p>
                : !first && <p className="quiet">{look.kit === 'none' ? 'Their abilities are not known yet, so the answer can only be a guess.' : 'Claude compares them with the characters you own. It uses your Claude plan and cannot look at anything else.'}</p>}
            </>
          )}
        {problem && <p role="alert">{problem}</p>}
      </div>
      {first && result(first)}
      {older.length > 0 && (
        <div className="older">
          <h3>Earlier advice</h3>
          {older.map((s) => <details key={s.key}><summary>{VERDICT[verdictFor(s.opinion.verdict, s.like)]}, {s.opinion.score} of 100, <span className="quiet">{ago(s.made, now)}</span></summary>{result(s)}</details>)}
        </div>
      )}
    </section>
  )
}
