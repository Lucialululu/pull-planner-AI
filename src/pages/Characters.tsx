import { useMemo, useState } from 'react'
import { useParams } from 'react-router'
import { Grid } from '../roster/Grid'
import { byRelease, entryOf, matches, NO_FILTERS, useRoster } from '../roster/store'
import { Choice, Select } from '../ui/fields'
import { Page, useOpen } from './Page'

const options = (all: string, values: string[]) => [['', all], ...[...new Set(values)].sort().map((v) => [v, v])] as [string, string][]

export function Characters() {
  const { characters, roster, filters, filter } = useRoster()
  const [quick, setQuick] = useState(false)
  const { id } = useParams()
  const open = useOpen('/characters')
  const sorted = useMemo(() => [...characters].sort(byRelease), [characters])
  const paths = useMemo(() => options('All paths', characters.map((c) => c.path)), [characters])
  const elements = useMemo(() => options('All elements', characters.map((c) => c.element)), [characters])
  // while adding quickly, a card stays put even if it no longer fits the owned filter
  const active = quick ? { ...filters, owned: '' } : filters
  const shown = sorted.filter((c) => matches(c, entryOf(roster, c.id), active))
  const owned = characters.filter((c) => roster[c.id]?.owned).length

  return (
    <Page title="All characters" note={`You own ${owned} of ${characters.length}.`} base="/characters" people={shown.map((c) => c.id)}>
      <div className="tools" role="search">
        <input type="search" aria-label="Search by name" placeholder="Search by name" value={filters.text} onChange={(e) => filter({ text: e.target.value })} />
        <Select label="Path" value={filters.path} options={paths} onChange={(path) => filter({ path })} />
        <Select label="Element" value={filters.element} options={elements} onChange={(element) => filter({ element })} />
        <Select label="Rarity" value={filters.rarity} options={[['', 'All rarities'], ['5', '5 stars'], ['4', '4 stars']]} onChange={(rarity) => filter({ rarity })} />
        {!quick && <Choice hidden label="Owned" value={filters.owned} options={[['', 'All'], ['yes', 'Owned'], ['no', 'Not owned']]} onChange={(v) => filter({ owned: v })} />}
        {quick && <p className="hint" role="status">Click the ones you own. {owned} so far.</p>}
        <button type="button" className="box-button cut lead" aria-pressed={quick} onClick={() => { setQuick(!quick); if (!quick && id) open(id) }}>{quick ? 'Done' : 'Quick add'}</button>
      </div>
      {shown.length ? <Grid characters={shown} openId={id} quick={quick} onOpen={open} /> : (
        <div className="empty"><h2>Nobody fits these filters</h2><button type="button" className="box-button cut" onClick={() => filter(NO_FILTERS)}>Clear filters</button></div>
      )}
    </Page>
  )
}
