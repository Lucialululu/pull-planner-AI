import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import { useRef, type ButtonHTMLAttributes } from 'react'
import { config } from '../scene/scene.config'
import { still } from '../state/input'

/**
 * A button whose face leans towards the mouse and springs back. Only the face
 * moves; the clickable area stays where it is.
 */
export function Magnetic({ children, className = '', ...rest }: ButtonHTMLAttributes<HTMLButtonElement>) {
  const root = useRef<HTMLButtonElement>(null)
  const face = useRef<HTMLSpanElement>(null)
  const text = useRef<HTMLSpanElement>(null)

  useGSAP(() => {
    let near = false
    const move = (e: PointerEvent) => {
      if (still.matches || e.pointerType === 'touch') return
      const r = root.current!.getBoundingClientRect()
      const { magnet, magnetReach: reach } = config.motion
      const inside = e.clientX > r.left - reach && e.clientX < r.right + reach && e.clientY > r.top - reach && e.clientY < r.bottom + reach
      if (inside) {
        const x = (e.clientX - r.left - r.width / 2) * magnet
        const y = (e.clientY - r.top - r.height / 2) * magnet
        gsap.to(face.current, { x, y, duration: 0.35, ease: 'power3.out', overwrite: true })
        // the word moves a little further than its frame
        gsap.to(text.current, { x: x * 0.35, y: y * 0.35, duration: 0.35, ease: 'power3.out', overwrite: true })
      } else if (near) gsap.to([face.current, text.current], { x: 0, y: 0, duration: 0.9, ease: 'elastic.out(1, 0.38)', overwrite: true })
      near = inside
    }
    window.addEventListener('pointermove', move)
    return () => window.removeEventListener('pointermove', move)
  }, { scope: root })

  return (
    <button ref={root} type="button" className={`magnetic ${className}`} {...rest}>
      <span ref={face} className="magnetic-face cut">
        <span ref={text}>{children}</span>
      </span>
    </button>
  )
}
