import { useCallback, useEffect, useRef, type PointerEvent } from 'react'
import type { Character } from '../../shared/schema.ts'
import { still } from '../state/input'
import { Card } from './Card'
import { artOf, entryOf, useRoster } from './store'

type Props = { characters: Character[]; openId?: string; quick?: boolean; badges?: boolean; onOpen: (id: string) => void }

export function Grid({ characters, openId, quick = false, badges = false, onOpen }: Props) {
  const roster = useRoster((s) => s.roster)
  const settings = useRoster((s) => s.settings)
  const latest = useRef({ quick, onOpen })
  useEffect(() => { latest.current = { quick, onOpen } })
  const pick = useCallback((id: string) => {
    if (!latest.current.quick) return latest.current.onOpen(id)
    const { roster, change } = useRoster.getState()
    void change(id, { owned: !entryOf(roster, id).owned })
  }, [])

  // one listener for all cards: the one under the mouse tilts, and its art shifts inside the frame
  const tilted = useRef<HTMLElement | null>(null)
  const settle = () => {
    tilted.current?.style.removeProperty('--x')
    tilted.current?.style.removeProperty('--y')
    tilted.current = null
  }
  const tilt = (e: PointerEvent) => {
    if (still.matches || e.pointerType === 'touch') return
    const el = (e.target as Element).closest<HTMLElement>('.card')
    if (el !== tilted.current) settle()
    if (!el) return
    tilted.current = el
    const r = el.getBoundingClientRect()
    el.style.setProperty('--x', ((e.clientX - r.left) / r.width - 0.5).toFixed(3))
    el.style.setProperty('--y', ((e.clientY - r.top) / r.height - 0.5).toFixed(3))
  }

  return (
    <ul className="grid" onPointerMove={tilt} onPointerLeave={settle}>
      {characters.map((c) => (
        <Card key={c.id} character={c} entry={entryOf(roster, c.id)} art={artOf(c, settings)} open={c.id === openId} quick={quick} badges={badges} onPick={pick} />
      ))}
    </ul>
  )
}
