import { useState } from 'react'

/** A second click makes sure. */
export function Remove({ what, onRemove }: { what: string; onRemove: () => void }) {
  const [sure, setSure] = useState(false)
  return <button type="button" className="text-button quiet" aria-label={`${sure ? 'Really remove' : 'Remove'} ${what}`} onClick={() => (sure ? onRemove() : setSure(true))} onBlur={() => setSure(false)}>{sure ? 'Really remove?' : 'Remove'}</button>
}
