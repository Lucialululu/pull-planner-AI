import { useEffect, useState, type ReactNode } from 'react'
import { NavLink } from 'react-router'
import { Roll } from './Roll'

export const Tabs = ({ label, tabs }: { label: string; tabs: [path: string, name: string][] }) => (
  <nav className="tabs" aria-label={label}>{tabs.map(([path, name]) => <NavLink key={path} to={path} end><Roll>{name}</Roll></NavLink>)}</nav>
)

let last: { group: string; at: number } | null = null
/** What belongs to a tab. It comes in from the side its tab is on; arriving on the page moves nothing. */
export function Tab({ group, at, children }: { group: string; at: number; children: ReactNode }) {
  const [from] = useState(() => (last?.group !== group || last.at === at ? undefined : last.at < at ? 'right' : 'left'))
  useEffect(() => {
    last = { group, at }
  }, [group, at])
  return <div className="tab" data-from={from}>{children}</div>
}
