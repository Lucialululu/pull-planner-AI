import { useEffect, useRef } from 'react'
import type { Build } from '../../shared/schema.ts'
import { Choice, Switch } from '../ui/fields'
import { Placeholder, useDrop } from './Card'
import { artOf, entryOf, useRoster } from './store'

const EIDOLONS = ['0', '1', '2', '3', '4', '5', '6'].map((n) => [n, `E${n}`] as const)
const BUILDS = [['', 'Not set'], ['not_built', 'Not built'], ['usable', 'Usable'], ['finished', 'Finished']] as const

/** One character: what I own of it. Every change is saved at once. */
export function Panel({ id, onClose }: { id: string; onClose: () => void }) {
  const c = useRoster((s) => s.characters.find((x) => x.id === id))
  const e = useRoster((s) => entryOf(s.roster, id))
  const settings = useRoster((s) => s.settings)
  const { change, setSettings, addArt, removeArt } = useRoster.getState()
  const drop = useDrop(id)
  const heading = useRef<HTMLHeadingElement>(null)

  useEffect(() => void heading.current?.focus({ preventScroll: true }), [id])
  useEffect(() => {
    const key = (ev: KeyboardEvent) => ev.key === 'Escape' && onClose()
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [onClose])

  if (!c) return null
  const art = artOf(c, settings)
  return (
    <aside className="panel" aria-labelledby="panel-name" data-owned={e.owned} data-drop={drop.over} {...drop.handlers}>
      <button type="button" className="text-button close" onClick={onClose}>Close</button>
      <div className="panel-art" key={art?.full}>{art ? <img src={art.full} alt={`${c.name}, splash art`} draggable={false} /> : <Placeholder name={c.name} />}</div>
      <div className="panel-body">
        <h2 id="panel-name" ref={heading} tabIndex={-1}>{c.name}</h2>
        <p className="quiet">{c.path}, {c.element}, {c.rarity} stars{c.release && `, since version ${c.release}`}</p>

        <Switch className="owned" checked={e.owned} onChange={(owned) => void change(id, { owned })}>Owned</Switch>
        <fieldset className="details" disabled={!e.owned}>
          <legend className="unseen">Details</legend>
          <Choice label="Eidolon" value={String(e.eidolon)} options={EIDOLONS} onChange={(v) => void change(id, { eidolon: Number(v) })} />
          <Switch checked={e.signature} onChange={(signature) => void change(id, { signature })}>Signature light cone</Switch>
          <Choice label="Build" value={e.build ?? ''} options={BUILDS} onChange={(v) => void change(id, { build: (v || null) as Build | null })} />
        </fieldset>
        {c.other !== undefined && (
          <Choice label="Trailblazer shown" value={settings.trailblazer} options={[['a', 'Caelus'], ['b', 'Stelle']]} onChange={(trailblazer) => void setSettings({ trailblazer })} />
        )}
        {(!c.art || c.ownArt) && (
          <div className="own-art">
            <p className="quiet">{c.ownArt ? 'You added this picture yourself.' : 'There is no splash art yet. Drop a picture here, or choose one.'}</p>
            <label className="text-button">
              {c.ownArt ? 'Choose another' : 'Choose a picture'}
              <input type="file" accept="image/*" className="unseen" onChange={(ev) => { const f = ev.target.files?.[0]; if (f) void addArt(id, f); ev.target.value = '' }} />
            </label>
            {c.ownArt && <button type="button" className="text-button" onClick={() => void removeArt(id)}>Remove it</button>}
          </div>
        )}
      </div>
    </aside>
  )
}
