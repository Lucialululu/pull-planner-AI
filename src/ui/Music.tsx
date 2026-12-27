import { useEffect } from 'react'
import { startMusic, useMusic } from '../state/music'

/** Turns the music on and off. The bars move while it plays. */
export function Music() {
  const { on, failed, toggle } = useMusic()
  useEffect(startMusic, [])
  return (
    <button type="button" className="music" aria-pressed={on} aria-label="Music" title={failed ? 'The music could not be loaded' : on ? 'Turn the music off' : 'Turn the music on'} onClick={toggle}>
      <span className="bars" aria-hidden="true"><i /><i /><i /><i /></span>
      <span className="word" aria-hidden="true">Music</span>
    </button>
  )
}
