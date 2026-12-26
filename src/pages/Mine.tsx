import { useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router'
import type { Character, ExportFile, Pulls } from '../../shared/schema.ts'
import { Grid } from '../roster/Grid'
import { byRelease, entryOf, useRoster } from '../roster/store'
import { Count, Select, Switch } from '../ui/fields'
import { Tab, Tabs } from '../ui/Tabs'
import { Page, useOpen } from './Page'

const SORTS = [['newest', 'Newest first'], ['name', 'By name'], ['path', 'By path'], ['eidolon', 'By eidolon']] as const

function PullsForm() {
  const pulls = useRoster((s) => s.pulls)
  const { setPulls } = useRoster.getState()
  const set = (p: Partial<Pulls>) => setPulls({ ...pulls, ...p })
  const banner = (title: string, b: Pulls['character'], change: (b: Pulls['character']) => void) => (
    <fieldset>
      <legend>{title}</legend>
      <Count label="Pity" value={b.pity} max={200} onChange={(pity) => change({ ...b, pity })} />
      <Switch checked={b.guaranteed} onChange={(guaranteed) => change({ ...b, guaranteed })}>Next one is guaranteed</Switch>
    </fieldset>
  )
  return (
    <section className="pulls" aria-labelledby="pulls-title">
      <h2 id="pulls-title">My pulls</h2>
      <div className="pulls-form">
        <fieldset>
          <legend>Savings</legend>
          <Count label="Jades" value={pulls.jades} max={9_999_999} onChange={(jades) => set({ jades })} />
          <Count label="Passes" value={pulls.passes} max={9_999_999} onChange={(passes) => set({ passes })} />
          <Count label="Jades per version" value={pulls.income} max={9_999_999} onChange={(income) => set({ income })} />
        </fieldset>
        {banner('Character banner', pulls.character, (character) => set({ character }))}
        {banner('Light cone banner', pulls.lightCone, (lightCone) => set({ lightCone }))}
      </div>
      <details className="how">
        <summary>Fate collaboration, which counts separately</summary>
        <div className="pulls-form">
          {banner('Character', pulls.fate.character, (character) => set({ fate: { ...pulls.fate, character } }))}
          {banner('Light cone', pulls.fate.lightCone, (lightCone) => set({ fate: { ...pulls.fate, lightCone } }))}
        </div>
      </details>
    </section>
  )
}

/** Everything in one file, out and in. */
function Transfer() {
  const input = useRef<HTMLInputElement>(null)
  const [file, setFile] = useState<ExportFile | null>(null)
  const [message, setMessage] = useState('')
  const roster = useRoster((s) => s.roster)
  const count = (r: ExportFile['roster']) => Object.values(r).filter((e) => e.owned).length

  const read = async (f: File) => {
    setMessage('')
    try {
      const data = JSON.parse(await f.text())
      if (data?.app !== 'pull-planner' || !data.roster) throw new Error()
      setFile(data)
    } catch {
      setFile(null)
      setMessage('That is not an export from this app.')
    }
  }
  const replace = async () => {
    try {
      await useRoster.getState().importFile(file!)
      setMessage('Imported. A backup of what was here before is in data/backups.')
    } catch (e) {
      setMessage(`Nothing was changed. ${(e as Error).message}`)
    }
    setFile(null)
  }
  return (
    <section className="transfer" aria-label="Export and import">
      <a className="text-button" href="/api/export" download>Export everything</a>
      <button type="button" className="text-button" onClick={() => input.current?.click()}>Import a file</button>
      <input ref={input} type="file" accept="application/json,.json" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) void read(f); e.target.value = '' }} />
      <div role="status">
        {file && (
          <p>
            This replaces your {count(roster)} characters, pulls and settings with the file from {String(file.exported).slice(0, 10)}, which has {count(file.roster)} characters.{' '}
            <button type="button" className="box-button cut" onClick={() => void replace()}>Replace</button>{' '}
            <button type="button" className="text-button" onClick={() => setFile(null)}>Cancel</button>
          </p>
        )}
        {message && <p>{message}</p>}
      </div>
    </section>
  )
}

export const MineTabs = () => <Tabs label="My characters" tabs={[['/mine', 'Characters'], ['/mine/teams', 'Teams']]} />

export function Mine() {
  const { characters, roster } = useRoster()
  const [sort, setSort] = useState<string>('newest')
  const { id } = useParams()
  const open = useOpen('/mine')
  const mine = useMemo(() => {
    const order: Record<string, (a: Character, b: Character) => number> = {
      newest: byRelease,
      name: (a, b) => a.name.localeCompare(b.name),
      path: (a, b) => a.path.localeCompare(b.path) || a.name.localeCompare(b.name),
      eidolon: (a, b) => entryOf(roster, b.id).eidolon - entryOf(roster, a.id).eidolon || a.name.localeCompare(b.name),
    }
    // one that is open stays in view when it is switched off, so it can be switched on again
    return characters.filter((c) => roster[c.id]?.owned || c.id === id).sort(order[sort])
  }, [characters, roster, sort, id])
  const owned = mine.filter((c) => roster[c.id]?.owned).length

  return (
    <Page title="My characters" note={owned === 1 ? 'One character.' : `${owned} characters.`} base="/mine" people={mine.map((c) => c.id)}>
      <MineTabs />
      <Tab group="mine" at={0}>
        <PullsForm />
        {mine.length ? (
          <>
            <div className="tools"><Select label="Sort" value={sort} options={SORTS} onChange={setSort} /></div>
            <Grid characters={mine} openId={id} badges onOpen={open} />
          </>
        ) : (
          <div className="empty"><h2>Nobody here yet</h2><p>Open <Link to="/characters">All characters</Link> and use Quick add to mark the ones you own.</p></div>
        )}
        <Transfer />
      </Tab>
    </Page>
  )
}
