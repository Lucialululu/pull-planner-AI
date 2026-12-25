import { lazy, Suspense, useEffect, useRef } from 'react'
import Stage from './scene/Stage'
import { port } from './scene/ship/Ship'
import { trackMouse } from './state/input'
import { skipFade, study, useStage } from './state/stage'
import { Magnetic } from './ui/Magnetic'

const DevPanel = import.meta.env.DEV ? lazy(() => import('./scene/DevPanel')) : null

/** Outside: the ship and one label, tied to its docking port by a thin line. */
function Outside({ shown }: { shown: boolean }) {
  const { go, point } = useStage.getState()
  const box = useRef<HTMLDivElement>(null)
  const line = useRef<SVGPolylineElement>(null)
  const dot = useRef<SVGCircleElement>(null)
  useEffect(() => {
    port.moved = () => {
      const r = box.current!.getBoundingClientRect()
      const y = r.top + r.height / 2
      const bend = Math.max(port.x + 12, Math.min(r.left - 28, port.x + Math.abs(y - port.y) + 12))
      line.current!.setAttribute('points', `${port.x},${port.y} ${bend},${y} ${r.left},${y}`)
      dot.current!.setAttribute('cx', String(port.x))
      dot.current!.setAttribute('cy', String(port.y))
    }
    return () => void (port.moved = () => {})
  }, [])
  return (
    <section className="layer outside" data-shown={shown} inert={!shown} aria-label="Outside the ship">
      <svg className="leader" aria-hidden="true"><polyline ref={line} /><circle ref={dot} r="3" /></svg>
      <div ref={box} className="board">
        <Magnetic
          onClick={() => go('observatory')}
          onPointerEnter={() => point(true)}
          onPointerLeave={() => point(false)}
          onFocus={(e) => e.currentTarget.matches(':focus-visible') && point(true)}
          onBlur={() => point(false)}
        >
          Board
        </Magnetic>
      </div>
    </section>
  )
}

function Inside({ shown }: { shown: boolean }) {
  return (
    <section className="layer inside" data-shown={shown} inert={!shown}>
      <div className="room-text">
        <h1>Observatory</h1>
        <p>Characters and banners that are on their way.</p>
        <Magnetic className="quiet" onClick={() => useStage.getState().go('ship')}>Outside view</Magnetic>
      </div>
    </section>
  )
}

export function App() {
  const place = useStage((s) => s.place)
  const hover = useStage((s) => s.hover)
  useEffect(trackMouse, [])
  return (
    <main onPointerDownCapture={skipFade} data-pointing={hover && place === 'ship'}>
      <Stage />
      {study === null && (
        <>
          <Outside shown={place === 'ship'} />
          <Inside shown={place === 'observatory'} />
        </>
      )}
      {DevPanel && study === null && <Suspense><DevPanel /></Suspense>}
    </main>
  )
}
