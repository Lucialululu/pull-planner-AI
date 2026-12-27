import { useLayoutEffect, useRef, useState, type AnimationEvent } from 'react'
import { createPortal } from 'react-dom'

type Props = {
  what: string
  /** in the question, where `what` would be too long for it */
  short?: string
  /** what removing it means */
  note: string
  label?: string
  className?: string
  onRemove: () => void
}

/** Asks in a window of its own before anything is removed. */
export function Remove({ what, short = what, note, label = 'Remove', className = 'quiet', onRemove }: Props) {
  const [asking, setAsking] = useState(false)
  return (
    <>
      <button type="button" className={`text-button ${className}`} aria-haspopup="dialog" aria-label={`Remove ${what}`} onClick={() => setAsking(true)}>{label}</button>
      {asking && createPortal(<Ask question={`Remove ${short}?`} note={note} onAnswer={(yes) => { setAsking(false); if (yes) onRemove() }} />, document.body)}
    </>
  )
}

function Ask({ question, note, onAnswer }: { question: string; note: string; onAnswer: (yes: boolean) => void }) {
  const root = useRef<HTMLDialogElement>(null)
  const no = useRef<HTMLButtonElement>(null)
  // the answer counts once the window has faded; only the first one does
  const [answer, setAnswer] = useState<boolean | null>(null)
  const say = (yes: boolean) => setAnswer((a) => a ?? yes)

  useLayoutEffect(() => {
    const el = root.current!, ring = document.querySelector<HTMLElement>('.cursor')
    el.showModal()
    no.current!.focus()
    // an open dialog lies above everything else, so the ring of the mouse has to come along
    if (ring) { ring.popover = 'manual'; ring.showPopover() }
    return () => {
      if (ring) ring.popover = null
      // gives the focus back to the button that opened it
      el.close()
    }
  }, [])

  const ended = (e: AnimationEvent) => { if (answer !== null && e.animationName === 'sure-out') onAnswer(answer) }
  return (
    <dialog
      ref={root} className="sure" aria-labelledby="sure-question" aria-describedby="sure-note" data-leaving={answer !== null} onAnimationEnd={ended}
      onCancel={(e) => { e.preventDefault(); say(false) }}
      // the keys belong to this window alone, not to the page or the character behind it
      onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); say(false) } }}
      onClick={(e) => { if (e.target === e.currentTarget) say(false) }}
    >
      <div className="sure-body cut">
        <h2 id="sure-question">{question}</h2>
        <p id="sure-note">{note}</p>
        <div className="sure-answers">
          <button type="button" className="box-button cut yes" onClick={() => say(true)}>Yes, remove</button>
          <button type="button" className="box-button cut" ref={no} onClick={() => say(false)}>No, keep it</button>
        </div>
      </div>
    </dialog>
  )
}
