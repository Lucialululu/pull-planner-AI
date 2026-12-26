import { memo, useState, type DragEvent } from 'react'
import type { Art, Character, Entry } from '../../shared/schema.ts'
import { useRoster } from './store'

/** The frame of every picture: a rectangle with two cut corners, like the doorways of the ship. */
const FRAME = 'M16 .6 H199.4 V234 L184 249.4 H.6 V16 Z'

/** Drawn when there is no picture yet. */
export function Placeholder({ name }: { name: string }) {
  const letters = name.split(/[\s•]+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('')
  return (
    <svg className="placeholder" viewBox="0 0 200 250" aria-hidden="true">
      <text x="100" y="143" textAnchor="middle" fontSize="50">{letters}</text>
    </svg>
  )
}

/** The small picture of someone, or the drawing in its place when there is none or it does not load. */
export function Face({ src, name, lazy = true }: { src?: string; name: string; lazy?: boolean }) {
  const [broken, setBroken] = useState<string>()
  if (!src || src === broken) return <Placeholder name={name} />
  return <img src={src} alt="" loading={lazy ? 'lazy' : 'eager'} decoding={lazy ? 'async' : 'auto'} draggable={false} onError={() => setBroken(src)} />
}

/** Lets a picture file be dropped on something. */
export function useDrop(id: string) {
  const [over, setOver] = useState(false)
  const files = (e: DragEvent) => e.dataTransfer.types.includes('Files')
  return {
    over,
    handlers: {
      onDragOver: (e: DragEvent) => { if (files(e)) { e.preventDefault(); setOver(true) } },
      onDragLeave: () => setOver(false),
      onDrop: (e: DragEvent) => {
        if (!files(e)) return
        e.preventDefault()
        setOver(false)
        const file = e.dataTransfer.files[0]
        if (file) void useRoster.getState().addArt(id, file)
      },
    },
  }
}

export const buildText = { not_built: 'Not built', usable: 'Usable', finished: 'Finished' } as const

type Props = { character: Character; entry: Entry; art: Art | null; open: boolean; quick: boolean; badges: boolean; onPick: (id: string) => void }

export const Card = memo(function Card({ character: c, entry: e, art, open, quick, badges, onPick }: Props) {
  const drop = useDrop(c.id)
  return (
    <li className="card" data-owned={e.owned} data-open={open} data-drop={drop.over} {...drop.handlers}>
      <button
        type="button"
        id={`card-${c.id}`}
        aria-pressed={quick ? e.owned : undefined}
        aria-label={`${c.name}, ${c.path}, ${c.element}, ${c.rarity} stars, ${e.owned ? 'owned' : 'not owned'}`}
        data-cursor={quick ? (e.owned ? 'Remove' : 'Add') : 'Open'}
        onClick={() => onPick(c.id)}
      >
        <span className="frame">
          <span className="art"><Face src={art?.card} name={c.name} /></span>
          <svg viewBox="0 0 200 250" aria-hidden="true"><path d={FRAME} /><path className="drawn" d={FRAME} pathLength="1" /></svg>
        </span>
        <span className="card-name">
          {c.name}
          <span className="rarity">{c.rarity}<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 0l2.6 7H20l-5.9 4.5L16.2 19 10 14.6 3.8 19l2.1-7.5L0 7h7.4z" /></svg></span>
        </span>
        <span className="card-kind">{c.path}, {c.element}</span>
        {badges && (
          <span className="badges">
            <b>E{e.eidolon}</b>
            {e.signature && <b>Signature</b>}
            {e.build && <span>{buildText[e.build]}</span>}
          </span>
        )}
      </button>
    </li>
  )
})
