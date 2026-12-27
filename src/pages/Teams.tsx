import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import { useMemo, useRef, useState, type CSSProperties } from 'react'
import { NEW_TEAM, nameOf, type MyTeam } from '../../shared/teams.ts'
import { names } from '../news/upcoming'
import { Face } from '../roster/Card'
import { useRoster } from '../roster/store'
import { still } from '../state/input'
import { everyone, STATE, type Someone } from '../teams/people'
import { Switch } from '../ui/fields'
import { fly, poseOf } from '../ui/fly'
import { glideTo, unfold } from '../ui/glide'
import { Remove } from '../ui/Remove'
import { Tab } from '../ui/Tabs'
import { MineTabs } from './Mine'
import { Page } from './Page'

const PLACES = [0, 1, 2, 3]
const FRAME = 'M16 .6 H199.4 V234 L184 249.4 H.6 V16 Z'
const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
const together = (name: string) => name.replace(' •', '\u00a0•')

/** What is still missing, in one sentence. */
function status(members: Someone[]) {
  const missing = members.filter((m) => m.state !== 'mine').map((m) => m.name)
  const free = 4 - members.length
  if (missing.length) return `Not owned yet: ${names(missing)}.`
  if (free === 4) return 'Nobody in it yet.'
  return free ? `All yours, with ${free === 1 ? 'one place' : `${free} places`} free.` : 'Complete. You could play this now.'
}

function Place({ at, who, open, onOpen }: { at: number; who: Someone | undefined; open: boolean; onOpen: () => void }) {
  return (
    <li className="card" data-owned={who?.state === 'mine'} data-open={open} data-free={!who} style={{ '--i': at } as CSSProperties}>
      <button type="button" aria-expanded={open} aria-label={who ? `${who.name}, ${STATE[who.state]}. Change` : 'Free place. Choose someone'} data-cursor={who ? 'Change' : 'Choose'} onClick={onOpen}>
        <span className="frame">
          <span className="art"><span key={who?.id} className="face">{who ? <Face src={who.art?.card} name={who.name} lazy={false} /> : <svg className="plus" viewBox="0 0 200 250" aria-hidden="true"><path d="M100 107V143M82 125H118" /></svg>}</span></span>
          <svg viewBox="0 0 200 250" aria-hidden="true"><path d={FRAME} /><path className="drawn" d={FRAME} pathLength="1" /><path className="drawn gold" d={FRAME} pathLength="1" /></svg>
        </span>
        <span className="member">{who ? together(who.name) : 'Free'}</span>
        <span className="quiet">{who ? STATE[who.state] : 'Choose someone'}</span>
      </button>
    </li>
  )
}

/** Everyone who can take a place, with a search field. It folds itself away before it goes. */
function Picker({ people, taken, filled, leaving, onPick, onClear, onClose, onGone }: { people: Someone[]; taken: string[]; filled: boolean; leaving: boolean; onPick: (id: string, card: HTMLElement) => void; onClear: () => void; onClose: () => void; onGone: () => void }) {
  const [text, setText] = useState('')
  const root = useRef<HTMLDivElement>(null)
  const field = useRef<HTMLInputElement>(null)
  const found = people.filter((p) => plain(`${p.name} ${p.kind}`).includes(plain(text.trim())))
  const first = found.find((p) => !taken.includes(p.id))
  const pick = (id: string, card: HTMLElement | null | undefined) => {
    if (!card) return
    onPick(id, card)
    setText('')
    // ready for the next name
    field.current?.focus({ preventScroll: true })
  }
  useGSAP(() => {
    const el = root.current!
    unfold(el, !leaving, leaving ? onGone : undefined)
    if (leaving) return
    glideTo(el.closest<HTMLElement>('.team')!)
    if (!still.matches) gsap.from([...el.querySelectorAll('.picker-list > li')].slice(0, 36), { opacity: 0, y: 26, duration: 0.5, ease: 'power3.out', stagger: 0.012, delay: 0.25, clearProps: 'all' })
  }, { dependencies: [leaving] })
  return (
    <div ref={root} className="picker" inert={leaving} onKeyDown={(e) => { if (e.key === 'Escape') onClose() }}>
      <div className="picker-top">
        <input
          ref={field} type="search" autoFocus aria-label="Search by name, path or element" placeholder="Name, path or element" value={text} onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && first && text.trim()) pick(first.id, root.current!.querySelector<HTMLElement>(`[data-id="${first.id}"]`)) }}
        />
        {filled && <button type="button" className="text-button" onClick={onClear}>Leave this place free</button>}
        <button type="button" className="box-button cut" onClick={onClose}>Done</button>
      </div>
      {/* whoever is in the team already stays in the list, so nothing moves under the mouse */}
      <ul className="picker-list">
        {found.map((p) => (
          <li key={p.id} className="card" data-owned={p.state === 'mine'} data-id={p.id}>
            <button type="button" disabled={taken.includes(p.id)} aria-label={`${p.name}, ${p.kind}, ${STATE[p.state]}${taken.includes(p.id) ? ', in this team' : ''}`} onClick={(e) => pick(p.id, e.currentTarget)}>
              <span className="frame"><span className="art"><Face src={p.art?.card} name={p.name} /></span></span>
              <span className="member">{together(p.name)}</span>
              {taken.includes(p.id) ? <span className="quiet">In this team</span> : p.state !== 'mine' && <span className="quiet">{STATE[p.state]}</span>}
            </button>
          </li>
        ))}
      </ul>
      {!found.length && <p className="quiet">Nobody fits “{text}”.</p>}
    </div>
  )
}

function TeamRow({ team: t, people, place, fresh, onPlace }: { team: MyTeam; people: Someone[]; place: number | null; fresh: boolean; onPlace: (place: number | null) => void }) {
  const { setTeam, removeTeam } = useRoster.getState()
  const root = useRef<HTMLLIElement>(null)
  // the list stays until it has folded away
  const [shown, setShown] = useState(place)
  if (place !== null && place !== shown) setShown(place)
  const members = t.members.map((id) => people.find((p) => p.id === id) ?? { id, name: id, art: null, kind: '', state: 'announced' as const })
  const name = nameOf(t, (id) => members.find((m) => m.id === id)?.name)
  useGSAP(() => { if (fresh) unfold(root.current!, true) }, { scope: root })

  const put = (id: string, card: HTMLElement) => {
    const at = Math.min(place!, t.members.length)
    const next = [...t.members]
    next[at] = id
    const picture = card.querySelector('.art > *')!
    const from = poseOf(picture, card.querySelector('.frame')), copy = picture.cloneNode(true) as Element
    setTeam({ ...t, members: next })
    // on to the next free place, until all four are there
    onPlace(next.length < 4 ? next.length : null)
    // the chosen one flies from the list into its frame, once that is drawn
    requestAnimationFrame(() => {
      const frame = root.current?.querySelectorAll('.places .frame')[at], face = frame?.querySelector<HTMLElement>('.face')
      if (face?.firstElementChild) fly(copy, from, face, poseOf(face.firstElementChild, frame), 0.55)
    })
  }
  return (
    <li ref={root} className="team" data-premium={t.premium} data-busy={place !== null} aria-label={name}>
      <div className="team-text">
        <input className="team-name" aria-label="Name of the team" placeholder={t.members.length ? name : 'Name this team'} maxLength={60} value={t.name} onChange={(e) => setTeam({ ...t, name: e.target.value })} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }} />
        <p role="status">{status(members)}</p>
        <Switch checked={t.premium} onChange={(premium) => setTeam({ ...t, premium })}>Premium team</Switch>
        <Remove what={name} short={t.name || t.members.length ? name : 'this team'} note={t.members.length ? 'Only the team goes. Its characters stay as they are.' : 'There is nobody in it yet.'} onRemove={() => unfold(root.current!, false, () => void removeTeam(t.key))} />
      </div>
      <ul className="places">
        {PLACES.map((i) => <Place key={i} at={i} who={members[i]} open={place === i} onOpen={() => onPlace(place === i ? null : Math.min(i, members.length))} />)}
      </ul>
      {shown !== null && (
        <Picker
          people={people} taken={t.members} filled={shown < t.members.length} leaving={place === null} onPick={put} onClose={() => onPlace(null)} onGone={() => setShown(null)}
          onClear={() => { setTeam({ ...t, members: t.members.filter((_, i) => i !== shown) }); onPlace(t.members.length - 1) }}
        />
      )}
    </li>
  )
}

/** Teams I put together, also with those I do not own yet. The advice looks at them too. */
export function Teams() {
  const { teams, characters, roster, settings, facts, portraits } = useRoster()
  const [open, setOpen] = useState<{ key: number; place: number } | null>(null)
  const [fresh, setFresh] = useState<number | null>(null)
  const people = useMemo(() => everyone({ characters, roster, settings, facts, portraits }), [characters, roster, settings, facts, portraits])
  const add = async () => {
    const key = await useRoster.getState().addTeam(NEW_TEAM)
    if (key === null) return
    setFresh(key)
    setOpen({ key, place: 0 })
  }
  const premium = teams.filter((t) => t.premium).length
  const button = <button type="button" className="box-button cut lead" onClick={() => void add()}>New team</button>
  return (
    <Page title="My characters" note={teams.length ? `${teams.length === 1 ? 'One team' : `${teams.length} teams`}${premium ? `, ${premium} premium` : ''}.` : 'Teams you put together yourself.'} base="/mine" tool={teams.length ? button : undefined}>
      <MineTabs />
      <Tab group="mine" at={1}>
        {teams.length ? (
          <ul className="my-teams" data-busy={open !== null}>
            {/* the newest is at the top, next to the button */}
            {[...teams].reverse().map((t) => <TeamRow key={t.key} team={t} people={people} fresh={t.key === fresh} place={open?.key === t.key ? open.place : null} onPlace={(place) => setOpen((o) => (place === null ? (o?.key === t.key ? null : o) : { key: t.key, place }))} />)}
          </ul>
        ) : (
          <div className="empty">
            <h2>No teams yet</h2>
            <p>Put four characters together. You can also choose those you do not own yet, or who are only announced. Mark a team as premium when it is the best version you are saving for. The advice then tells you who completes it or makes it better.</p>
            {button}
          </div>
        )}
      </Tab>
    </Page>
  )
}
