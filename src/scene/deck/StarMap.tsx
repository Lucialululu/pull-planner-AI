import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { still } from '../../state/input'
import { dice } from '../retro/props'
import { config } from '../scene.config'
import { MAIN } from './buildOffice'
import { outline, shapeOf } from './parts'

/** The large screen is drawn in pixels about as large as those of the room. */
const W = 208, H = Math.round((W * MAIN.h) / MAIN.w), CX = W / 2, CY = H / 2
const NIGHT = '#0a1719', FAINT = '#143234', DIM = '#22585a', MID = '#3f938c', BRIGHT = '#93e2d3', WARM = '#f0843a', PALE = '#efe3cb'

/** A map of a galaxy with routes through it, and the readings of a ship around it. */
function painter(c: CanvasRenderingContext2D) {
  const box = (x: number, y: number, w: number, h: number, hex: string) => { c.fillStyle = hex; c.fillRect(Math.round(x), Math.round(y), w, h) }
  const line = (ax: number, ay: number, bx: number, by: number, hex: string, gap = 1) => { const n = Math.max(Math.abs(bx - ax), Math.abs(by - ay)); for (let i = 0; i <= n; i += gap) box(ax + ((bx - ax) * i) / n, ay + ((by - ay) * i) / n, 1, 1, hex) }
  const arc = (x: number, y: number, rx: number, ry: number, from: number, to: number, hex: string, gap = 1) => { const n = Math.max(4, Math.round((to - from) * Math.max(rx, ry))); for (let i = 0; i <= n; i += gap) { const a = from + ((to - from) * i) / n; box(x + Math.cos(a) * rx, y + Math.sin(a) * ry, 1, 1, hex) } }
  const rim = (x: number, y: number, w: number, h: number, hex: string) => { box(x, y, w, 1, hex); box(x, y + h - 1, w, 1, hex); box(x, y, 1, h, hex); box(x + w - 1, y, 1, h, hex) }

  const d = dice(5)
  // two arms wind out from the middle; most stars lie along them
  const stars = Array.from({ length: 620 }, (_, i) => { const r = 12 + 56 * Math.pow(d(), 0.8), spread = d(-1, 1) * d(0, 1); return { r, a: (i % 2) * Math.PI + r * 0.062 + spread * 0.8, hex: d() > 0.9 ? PALE : d() > 0.55 ? MID : d() > 0.4 ? BRIGHT : DIM } })
  const ports = [[-52, -15], [-33, 13], [-43, 27], [35, -21], [50, 4], [31, 21], [56, 25]] as const
  const routes = [[0, 1], [1, 2], [3, 4], [4, 6], [5, 6], [1, 5], [0, 3]] as const
  const words = Array.from({ length: 40 }, () => d(0.35, 1))

  return (t: number) => {
    box(0, 0, W, H, NIGHT)
    for (let x = 8; x < W; x += 12) for (let y = 7; y < H; y += 12) box(x, y, 1, 1, DIM)

    // the galaxy, seen at a slant, turning slowly
    for (const { r, a, hex } of stars) box(CX + Math.cos(a - t * 0.02) * r, CY + Math.sin(a - t * 0.02) * r * 0.62, 1, 1, hex)
    arc(CX, CY, 28, 28, 0, Math.PI * 2, MID)
    arc(CX, CY, 32, 32, t * 0.25, t * 0.25 + 1.9, BRIGHT)
    arc(CX, CY, 32, 32, t * 0.25 + 3, t * 0.25 + 4.1, WARM)
    for (let i = 0; i < 36; i++) { const q = (i / 36) * Math.PI * 2 - t * 0.05, l = i % 3 ? 1 : 3; for (let k = 0; k < l; k++) box(CX + Math.cos(q) * (36 + k), CY + Math.sin(q) * (36 + k), 1, 1, i % 3 ? DIM : MID) }

    // ports, and ships on their way between them
    routes.forEach(([a, b], i) => {
      const [ax, ay] = ports[a], [bx, by] = ports[b]
      line(CX + ax, CY + ay, CX + bx, CY + by, DIM, 2)
      const k = (t * 0.07 + i * 0.31) % 1
      box(CX + ax + (bx - ax) * k - 0.5, CY + ay + (by - ay) * k - 0.5, 2, 2, WARM)
    })
    ports.forEach(([x, y], i) => { box(CX + x - 1, CY + y - 1, 3, 3, i === 4 ? WARM : BRIGHT); if (i === 4 || i === 0) rim(CX + x - 4, CY + y - 4, 9, 9, i ? WARM : MID); box(CX + x + 6, CY + y - 1, 7 + (i % 3) * 3, 1, MID); box(CX + x + 6, CY + y + 1, 5 + (i % 2) * 3, 1, DIM) })

    // left: a list, and bars that breathe
    rim(5, 9, 38, 40, DIM); box(5, 9, 38, 4, DIM); box(7, 10, 17, 2, BRIGHT)
    for (let i = 0; i < 8; i++) { const on = i === Math.floor(t * 0.5) % 8; box(8, 17 + i * 4, 2, 2, on ? WARM : MID); box(12, 17 + i * 4, Math.round(24 * words[i]), 1, on ? PALE : MID); box(12, 19 + i * 4, Math.round(14 * words[i + 8]), 1, DIM) }
    rim(5, 53, 38, 35, DIM)
    for (let i = 0; i < 10; i++) { const h = Math.round(5 + 22 * Math.abs(Math.sin(i * 1.7 + 0.6 + 0.35 * Math.sin(t * 0.6 + i)))); box(8 + i * 3.3, 85 - h, 2, h, i === 6 ? WARM : i % 2 ? MID : DIM) }

    // right: a dial, a radar, and a curve that wanders by
    const X = W - 43
    rim(X, 9, 38, 34, DIM)
    arc(X + 19, 26, 12, 12, 0, Math.PI * 2, DIM); arc(X + 19, 26, 8, 8, 0, Math.PI * 2, FAINT); arc(X + 19, 26, 12, 12, -2.4, -2.4 + 2.6 + Math.sin(t * 0.4), BRIGHT)
    { const a = t * 0.8; line(X + 19, 26, X + 19 + Math.cos(a) * 11, 26 + Math.sin(a) * 11, MID); box(X + 23, 20, 2, 2, WARM); box(X + 13, 29, 1, 1, PALE) }
    rim(X, 47, 38, 18, DIM)
    for (let i = 1; i < 37; i++) { const q = i * 0.33 + t * 0.9; box(X + i, 56 + 4 * Math.sin(q) + 2 * Math.sin(q * 2.3), 1, 1, WARM); box(X + i, 57 + 3 * Math.sin(q * 0.6 + 2), 1, 1, MID) }
    rim(X, 69, 38, 19, DIM)
    for (let i = 0; i < 4; i++) { box(X + 3, 73 + i * 4, 32, 1, FAINT); box(X + 3, 73 + i * 4, Math.round(32 * (0.3 + 0.6 * words[20 + i])), 1, i === 1 ? WARM : BRIGHT) }

    // along the top and the bottom
    for (let i = 0; i < 9; i++) box(58 + i * 11, 4, i % 3 ? 5 : 8, 2, i === 2 ? WARM : i % 2 ? DIM : MID)
    box(52, H - 6, W - 104, 1, DIM); box(52 + ((t * 5) % (W - 116)), H - 7, 12, 3, BRIGHT)
  }
}

/** The moving map on the large screen. */
export function StarMap({ level }: { level: { value: number } }) {
  const { shape, material, map, paint } = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = W
    canvas.height = H
    const paint = painter(canvas.getContext('2d')!)
    paint(0)
    const map = new THREE.CanvasTexture(canvas)
    map.magFilter = map.minFilter = THREE.NearestFilter
    map.generateMipmaps = false
    const shape = new THREE.ShapeGeometry(shapeOf(outline(MAIN.w, MAIN.h, MAIN.cut, 0.02)))
    const p = shape.getAttribute('position'), uv = shape.getAttribute('uv')
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / MAIN.w + 0.5, p.getY(i) / MAIN.h)
    const material = new THREE.ShaderMaterial({
      uniforms: { uMap: { value: map }, uLevel: level, uLift: { value: config.deck.lift * 0.4 } },
      vertexShader: 'uniform float uLift; varying vec2 vUv; void main() { vUv = uv; vec4 p = modelViewMatrix * vec4(position, 1.0); p.xyz *= 1.0 - uLift / max(length(p.xyz), 0.1); gl_Position = projectionMatrix * p; }',
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap; uniform float uLevel; varying vec2 vUv;
        void main() {
          // tones as they appear on screen, a little brighter in the middle
          vec3 c = texture2D(uMap, vUv).rgb * uLevel * (1.08 - 0.5 * dot(vUv - 0.5, vUv - 0.5));
          gl_FragColor = vec4(pow(c, vec3(2.2)), 1.0);
          #include <colorspace_fragment>
        }`,
    })
    return { shape, material, map, paint }
  }, [level])
  const shown = useRef(0)
  useFrame(({ clock }) => {
    // eight pictures a second, like an old display
    const step = Math.floor(clock.elapsedTime * 8)
    if (still.matches || step === shown.current) return
    shown.current = step
    paint(step / 8)
    map.needsUpdate = true
  })
  return <mesh geometry={shape} material={material} position={[MAIN.x, MAIN.y, MAIN.z]} raycast={() => null} />
}
