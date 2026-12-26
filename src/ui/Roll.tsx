import type { CSSProperties } from 'react'

/** A word whose letters roll over to orange, one after the other, once its link is the active one. */
export function Roll({ children: word }: { children: string }) {
  return (
    <>
      <span className="unseen">{word}</span>
      <span className="roll" aria-hidden="true">
        {word.split(' ').map((w, k, all) => {
          const before = all.slice(0, k).join(' ').length + (k ? 1 : 0)
          return <span key={k}>{[...w].map((l, i) => <i key={i} data-l={l} style={{ '--i': before + i } as CSSProperties}>{l}</i>)}{k < all.length - 1 && '\u00a0'}</span>
        })}
      </span>
    </>
  )
}
