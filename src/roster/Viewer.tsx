import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import type { Build } from '../../shared/schema.ts'
import { still } from '../state/input'
import { Choice, Switch } from '../ui/fields'
import { Remove } from '../ui/Remove'
import { Sharp } from '../ui/Sharp'
import { useDrop } from './Card'
import { artOf, entryOf, useRoster } from './store'

const EIDOLONS = ['0', '1', '2', '3', '4', '5', '6'].map((n) => [n, `E${n}`] as const)
const BUILDS = [['', 'Not set'], ['not_built', 'Not built'], ['usable', 'Usable'], ['finished', 'Finished']] as const

/** How a card cuts its picture, in shares of that picture, and the same shape with nothing cut off. */
const CARD = 'polygon(20.8% 5.6%, 84.7% 5.6%, 84.7% 86.8%, 79.2% 92.4%, 15.3% 92.4%, 15.3% 11.1%)'
const WHOLE = 'polygon(0% 0%, 100% 0%, 100% 100%, 100% 100%, 0% 100%, 0% 0%)'

const cardOf = (id: string) => document.getElementById(`card-${id}`)?.closest<HTMLElement>('.card') ?? null
/** How many cards stand next to each other right now. */
const columns = () => { const g = document.querySelector('.grid'); return g ? getComputedStyle(g).gridTemplateColumns.split(' ').length : 1 }

type Props = {
  id: string
  /** everyone in the grid behind it, in the same order */
  people: string[]
  /** it is on its way out; `onGone` follows when it is */
  leaving: boolean
  onGo: (id: string) => void
  onClose: () => void
  onGone: () => void
}

/**
 * One character on the whole window. The picture grows out of its card and goes
 * back into it; the arrow keys move through the grid behind. Every change is
 * saved at once.
 */
export function Viewer({ id, people, leaving, onGo, onClose, onGone }: Props) {
  // whoever no longer fits the filter after a change keeps the place while this is open
  const [order] = useState(people)
  const [wide, setWide] = useState(columns)
  const at = order.indexOf(id)
  const c = useRoster((s) => s.characters.find((x) => x.id === id))
  const root = useRef<HTMLDivElement>(null)
  const pictures = useRef<HTMLDivElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const drop = useDrop(id)

  // the one before stays until it has slid away
  const [shown, setShown] = useState<{ now: string; before: string | null }>({ now: id, before: null })
  if (shown.now !== id) setShown({ now: id, before: shown.now })
  /** which way the pictures move; from the keys, otherwise from the order */
  const way = useRef<[number, number] | null>(null)

  // where the last key led to, which may be ahead of what is drawn
  const aim = useRef(at)
  useEffect(() => { aim.current = at }, [at])

  const go = useCallback((x: number, y: number) => {
    const n = columns(), at = aim.current
    const last = order.length - 1
    let to = at + x + y * n
    // the last row may be shorter
    if (y > 0 && to > last && Math.floor(at / n) < Math.floor(last / n)) to = last
    if (at < 0) to = 0
    if (to < 0 || to > last || to === at) {
      if (!still.matches) gsap.fromTo(pictures.current, { x: -x * 26, y: -y * 26 }, { x: 0, y: 0, duration: 0.5, ease: 'elastic.out(1, 0.5)', overwrite: true })
      return
    }
    way.current = [x, y]
    aim.current = to
    onGo(order[to])
  }, [order, onGo])

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || leaving) return
      if (e.key === 'Escape') return onClose()
      const move = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, [number, number]>)[e.key]
      // whoever has tabbed to a row of choices needs the arrows there
      if (!move || (e.target instanceof HTMLInputElement && e.target.type === 'radio')) return
      e.preventDefault()
      go(...move)
    }
    const size = () => setWide(columns())
    size()
    window.addEventListener('keydown', key)
    window.addEventListener('resize', size)
    return () => {
      window.removeEventListener('keydown', key)
      window.removeEventListener('resize', size)
    }
  }, [go, onClose, leaving])

  // the page behind rests: nothing in it can be reached or scrolled
  useLayoutEffect(() => {
    if (leaving) return
    const behind = [...document.querySelectorAll<HTMLElement>('.nav, .page > *')].filter((el) => !el.contains(root.current))
    for (const el of behind) el.inert = true
    return () => { for (const el of behind) el.inert = false }
  }, [leaving])
  useEffect(() => { if (!leaving) heading.current?.focus({ preventScroll: true }) }, [id, leaving])

  /** Where the picture of a card is, seen from the big one. Brings the card into view first. */
  const fromCard = useCallback((who: string, big: HTMLElement) => {
    const card = cardOf(who)
    const img = card?.querySelector<HTMLElement>('.art > *')
    if (!card || !img) return null
    const r = card.getBoundingClientRect()
    if (r.top < 70 || r.bottom > window.innerHeight) card.scrollIntoView({ block: 'center' })
    const frame = card.querySelector('.frame')!.getBoundingClientRect()
    // the same numbers as .art img in styles.css; read from the frame, because the picture itself may be shifted by the mouse
    const width = frame.width * 1.44
    const x = frame.left + frame.width * 0.5, y = frame.top - frame.height * 0.08 + width / 2
    const b = big.getBoundingClientRect()
    return {
      x: x - (b.left + b.width / 2) + Number(gsap.getProperty(big, 'x')),
      y: y - (b.top + b.height / 2) + Number(gsap.getProperty(big, 'y')),
      scale: width / big.offsetWidth,
    }
  }, [])

  const opened = useRef(false)
  // in from the card, and back into it
  useGSAP(() => {
    const el = root.current!
    const big = pictures.current!.querySelector<HTMLElement>('.viewer-picture[data-now="true"]')
    const ground = el.querySelector('.viewer-ground'), parts = el.querySelectorAll('[data-part]'), letters = el.querySelectorAll('.viewer-name i')
    const card = cardOf(id)
    const owned = entryOf(useRoster.getState().roster, id).owned
    if (still.matches) {
      gsap.to(el, { autoAlpha: leaving ? 0 : 1, duration: 0.15, onComplete: leaving ? onGone : undefined })
      if (!leaving) gsap.set(ground, { opacity: 1 })
      return
    }
    if (leaving) {
      const to = big && fromCard(id, big)
      const art = card?.querySelector<HTMLElement>('.art')
      if (art) art.style.visibility = 'hidden'
      const end = () => { if (art) art.style.visibility = ''; onGone() }
      const t = gsap.timeline({ onComplete: end })
      t.to(letters, { yPercent: -110, duration: 0.25, ease: 'power2.in', stagger: 0.015, overwrite: true }, 0)
      t.to(parts, { opacity: 0, x: 24, duration: 0.22, ease: 'power2.in', stagger: { each: 0.018, from: 'end' }, overwrite: true }, 0)
      t.to(pictures.current, { x: 0, y: 0, duration: 0.3, overwrite: true }, 0)
      if (big && to) {
        t.fromTo(big, { clipPath: WHOLE }, { ...to, clipPath: CARD, opacity: owned ? 1 : 0.5, filter: `grayscale(${owned ? 0 : 1})`, duration: 0.6, ease: 'power3.inOut', overwrite: true }, 0.05)
      } else t.to(big, { opacity: 0, scale: 0.94, duration: 0.35, ease: 'power2.in', overwrite: true }, 0)
      t.to(ground, { opacity: 0, duration: 0.4, ease: 'power1.inOut' }, 0.22)
      return () => { if (art) art.style.visibility = '' }
    }
    // changed my mind while it was closing, or opened just now
    const first = !opened.current
    opened.current = true
    const from = first && big ? fromCard(id, big) : null
    const t = gsap.timeline()
    if (big && from) {
      const art = card?.querySelector<HTMLElement>('.art')
      if (art) art.style.visibility = 'hidden'
      t.fromTo(big, { ...from, clipPath: CARD, opacity: owned ? 1 : 0.5, filter: `grayscale(${owned ? 0 : 1})` }, { x: 0, y: 0, scale: 1, clipPath: WHOLE, opacity: 1, filter: 'grayscale(0)', duration: 0.85, ease: 'expo.inOut', onComplete: () => { gsap.set(big, { clearProps: 'clipPath,filter' }); if (art) art.style.visibility = '' } }, 0)
      // without the picture in it, nobody sees when the card gets it back
      t.fromTo(ground, { opacity: 0 }, { opacity: 1, duration: 0.45, ease: 'power1.inOut' }, 0.1)
    } else {
      t.to(ground, { opacity: 1, duration: first ? 0.01 : 0.3 }, 0)
      if (big) t.to(big, { x: 0, y: 0, scale: 1, opacity: 1, filter: 'grayscale(0)', clipPath: WHOLE, duration: first ? 0.01 : 0.5, ease: 'power3.out', overwrite: true, clearProps: 'clipPath,filter' }, 0)
    }
    const after = from ? 0.5 : 0.1
    t.fromTo(letters, { yPercent: 110 }, { yPercent: 0, duration: 0.7, ease: 'expo.out', stagger: 0.022, overwrite: true }, after)
    t.fromTo(parts, { opacity: 0, x: 0, y: 22 }, { opacity: 1, x: 0, y: 0, duration: 0.55, ease: 'power3.out', stagger: 0.055, overwrite: true, clearProps: 'transform' }, after + 0.08)
  }, { scope: root, dependencies: [leaving] })

  // from one to the next: both pictures fly the way of the key
  const settled = useRef(id)
  useGSAP(() => {
    if (settled.current === id) return
    const was = order.indexOf(settled.current)
    settled.current = id
    const [x, y] = way.current ?? [Math.sign(at - was) || 1, 0]
    way.current = null
    const now = pictures.current!.querySelector('.viewer-picture[data-now="true"]'), before = pictures.current!.querySelector('.viewer-picture[data-now="false"]')
    const over = () => setShown((s) => (s.now === id ? { now: id, before: null } : s))
    // the grid behind follows, so closing lands on the right card
    const card = cardOf(id)
    const r = card?.getBoundingClientRect()
    if (r && (r.top < 70 || r.bottom > window.innerHeight)) card!.scrollIntoView({ block: 'center' })
    if (still.matches) return over()
    const w = window.innerWidth, h = window.innerHeight
    gsap.fromTo(before, { filter: 'none', clipPath: 'none' }, { x: -x * w * 0.3, y: -y * h * 0.5, scale: 0.9, opacity: 0, duration: 0.42, ease: 'power2.in', overwrite: true, onComplete: over })
    gsap.fromTo(now, { x: x * w * 0.34, y: y * h * 0.55, scale: 1.06, opacity: 0 }, { x: 0, y: 0, scale: 1, opacity: 1, duration: 0.75, delay: 0.1, ease: 'expo.out', overwrite: true })
    const from = y < 0 || x < 0 ? -110 : 110
    gsap.fromTo(root.current!.querySelectorAll('.viewer-name i'), { yPercent: from }, { yPercent: 0, duration: 0.6, delay: 0.08, ease: 'expo.out', stagger: 0.016, overwrite: true })
    gsap.fromTo(root.current!.querySelector('.viewer-kind'), { opacity: 0, x: x * 18, y: y * 12 }, { opacity: 1, x: 0, y: 0, duration: 0.5, delay: 0.15, ease: 'power3.out', overwrite: true })
  }, { scope: root, dependencies: [id] })

  // the picture leans a little with the mouse, which gives it depth
  useGSAP(() => {
    const el = root.current!.querySelector('.viewer-lean')
    const x = gsap.quickTo(el, 'x', { duration: 0.9, ease: 'power3.out' }), y = gsap.quickTo(el, 'y', { duration: 0.9, ease: 'power3.out' })
    const move = (e: PointerEvent) => {
      if (still.matches || e.pointerType === 'touch') return
      x((0.5 - e.clientX / window.innerWidth) * 34)
      y((0.5 - e.clientY / window.innerHeight) * 24)
    }
    window.addEventListener('pointermove', move)
    return () => window.removeEventListener('pointermove', move)
  }, { scope: root })

  if (!c) return null
  return (
    <div
      ref={root} className="viewer" role="dialog" aria-modal="true" aria-labelledby="viewer-name" data-drop={drop.over} {...drop.handlers}
      // after a click the arrows belong to the grid again, not to the choice that was clicked
      onClick={(e) => { if (e.detail > 0 && e.target instanceof HTMLInputElement && e.target.type !== 'file') heading.current?.focus({ preventScroll: true }) }}
    >
      <div className="viewer-ground" />
      <div className="viewer-stage">
        <div className="viewer-lean">
          <div ref={pictures} className="viewer-pictures">
            {[shown.before, shown.now].map((who) => who && <Picture key={who} id={who} now={who === shown.now} />)}
          </div>
        </div>
      </div>
      <div className="viewer-side">
        <div className="viewer-top" data-part><button type="button" className="box-button cut" onClick={onClose}>Close</button></div>
        <h2 id="viewer-name" className="viewer-name" ref={heading} tabIndex={-1} aria-label={c.name}>
          {c.name.split(' ').map((w, i) => <span key={`${id}${i}`} aria-hidden="true">{[...w].map((l, k) => <i key={k}>{l}</i>)}</span>)}
        </h2>
        <p className="viewer-kind quiet" data-part>{c.path}, {c.element}, {c.rarity} stars{c.release && `, since version ${c.release}`}</p>
        <Details id={id} />
        <footer className="viewer-foot" data-part>
          <div className="viewer-keys">
            <button type="button" className="arrow" data-magnet aria-label="Previous character" disabled={at <= 0} onClick={() => go(-1, 0)}><Arrow turn={180} /></button>
            <button type="button" className="arrow" data-magnet aria-label="Next character" disabled={at < 0 || at === order.length - 1} onClick={() => go(1, 0)}><Arrow turn={0} /></button>
          </div>
          <p className="quiet">{at >= 0 && <><b>{at + 1}</b> of {order.length}<br /></>}Arrow keys move, Esc closes</p>
          <Map order={order} at={at} wide={wide} />
        </footer>
      </div>
    </div>
  )
}

const Arrow = ({ turn }: { turn: number }) => <svg viewBox="0 0 20 20" aria-hidden="true" style={{ transform: `rotate(${turn}deg)` }}><path d="M3 10H17M11 4L17 10L11 16" /></svg>

function Picture({ id, now }: { id: string; now: boolean }) {
  const c = useRoster((s) => s.characters.find((x) => x.id === id))
  const settings = useRoster((s) => s.settings)
  const art = c && artOf(c, settings)
  return <div className="viewer-picture" data-now={now}>{c && <Sharp art={art ?? null} name={c.name} seen={now} />}</div>
}

/** The whole grid in tiny squares: mine are bright, and the ember one is where I am. */
function Map({ order, at, wide }: { order: string[]; at: number; wide: number }) {
  const roster = useRoster((s) => s.roster)
  const rows = Math.ceil(order.length / wide)
  const mine = useMemo(() => order.map((x) => !!roster[x]?.owned), [order, roster])
  if (order.length < 2) return null
  return (
    <div className="viewer-map" aria-hidden="true" style={{ '--wide': wide, '--rows': rows } as CSSProperties}>
      {order.map((x, i) => <i key={x} data-owned={mine[i]} />)}
      {at >= 0 && <b style={{ transform: `translate(${(at % wide) * 100}%, ${Math.floor(at / wide) * 100}%)` }} />}
    </div>
  )
}

function Details({ id }: { id: string }) {
  const c = useRoster((s) => s.characters.find((x) => x.id === id))
  const e = useRoster((s) => entryOf(s.roster, id))
  const settings = useRoster((s) => s.settings)
  const { change, setSettings, addArt, removeArt } = useRoster.getState()
  if (!c) return null
  return (
    <div className="viewer-details">
      <div data-part><Switch className="owned" checked={e.owned} onChange={(owned) => void change(id, { owned })}>Owned</Switch></div>
      <fieldset className="details" disabled={!e.owned}>
        <legend className="unseen">Details</legend>
        <div data-part><Choice label="Eidolon" value={String(e.eidolon)} options={EIDOLONS} onChange={(v) => void change(id, { eidolon: Number(v) })} /></div>
        <div data-part><Switch checked={e.signature} onChange={(signature) => void change(id, { signature })}>Signature light cone</Switch></div>
        <div data-part><Choice label="Build" value={e.build ?? ''} options={BUILDS} onChange={(v) => void change(id, { build: (v || null) as Build | null })} /></div>
      </fieldset>
      {c.other !== undefined && (
        <div data-part><Choice label="Trailblazer shown" value={settings.trailblazer} options={[['a', 'Caelus'], ['b', 'Stelle']]} onChange={(trailblazer) => void setSettings({ trailblazer })} /></div>
      )}
      {(!c.art || c.ownArt) && (
        <div className="own-art" data-part>
          <p className="quiet">{c.ownArt ? 'You added this picture yourself.' : 'There is no splash art yet. Drop a picture here, or choose one.'}</p>
          <label className="text-button">
            {c.ownArt ? 'Choose another' : 'Choose a picture'}
            <input type="file" accept="image/*" className="unseen" onChange={(ev) => { const f = ev.target.files?.[0]; if (f) void addArt(id, f); ev.target.value = '' }} />
          </label>
          {c.ownArt && <Remove what={`your picture of ${c.name}`} note="The file you chose it from stays where it is." label="Remove it" className="" onRemove={() => void removeArt(id)} />}
        </div>
      )}
    </div>
  )
}
