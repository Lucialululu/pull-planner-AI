import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { mouse, still } from '../state/input'
import { fade, flight, insideReady, jump, useStage, view, wake, type PlaceName } from '../state/stage'
import { jumpHole, Tunnel } from './jump/Tunnel'
import { PageSky } from './PageSky'
import { places, type Frame } from './place'
import { Inside } from './rooms/Inside'
import { config } from './scene.config'
import { Ship } from './ship/Ship'

/**
 * Joins two finished pictures. A crossfade mixes them; during the jump the
 * second one shines through the first, or opens up in the middle of it.
 */
function makeMixer() {
  const target = () => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 })
  const a = target()
  const b = target()
  const material = new THREE.ShaderMaterial({
    uniforms: { uA: { value: a.texture }, uB: { value: b.texture }, uT: { value: 0 }, uJoin: { value: 0 }, uHole: { value: 0 }, uAspect: { value: 1 } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: /* glsl */ `
      uniform sampler2D uA, uB; uniform float uT, uJoin, uHole, uAspect; varying vec2 vUv;
      void main() {
        // mixed as seen on screen, so neither picture dips or flashes half way
        vec3 a = pow(max(texture2D(uA, vUv).rgb, 0.0), vec3(1.0 / 2.2));
        vec3 b = pow(max(texture2D(uB, vUv).rgb, 0.0), vec3(1.0 / 2.2));
        vec3 c = mix(a, b, uT);
        if (uJoin > 1.5) {
          // the far end of the tunnel has eight sides like its walls, and a soft rim
          vec2 p = abs((vUv - 0.5) * 2.0 * vec2(uAspect, 1.0));
          float r = max(max(p.x, p.y), (p.x + p.y) * 0.7071) / uHole;
          float open = 1.0 - smoothstep(0.82, 1.0, r);
          c = max(a * (1.0 - open), b * open);
        } else if (uJoin > 0.5) c = max(a, b);
        gl_FragColor = vec4(pow(c, vec3(2.2)), 1.0);
        #include <colorspace_fragment>
      }`,
    depthTest: false,
    depthWrite: false,
  })
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material)
  quad.frustumCulled = false
  const scene = new THREE.Scene().add(quad)
  return { a, b, material, scene, camera: new THREE.Camera() }
}

/** Runs every frame: eases what follows the mouse, prepares the visible places and draws them. */
function Director({ onSlow, homeNeeded }: { onSlow: () => void; homeNeeded: boolean }) {
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  const invalidate = useThree((s) => s.invalidate)
  const mixer = useMemo(makeMixer, [])
  const now = useMemo(
    () => ({
      time: 0, mx: 0, my: 0, slow: 0,
      awake: 0,
      reveal: { ship: 0, inside: 0, page: 1, tunnel: 1 } as Record<PlaceName, number>,
      size: new THREE.Vector2(),
    }),
    [],
  )
  useEffect(() => {
    wake.invalidate = invalidate
    return () => {
      mixer.a.dispose()
      mixer.b.dispose()
      mixer.material.dispose()
    }
  }, [invalidate, mixer])

  // The jump draws into two pictures, which needs its own version of every shader. While the ship rests they are
  // compiled in the background, then each place is drawn once out of sight, so nothing has to stop for it later.
  const rehearsal = useRef<PlaceName[] | null>(null)
  useEffect(() => {
    if (!homeNeeded) return
    let live = true
    const compile = (target: THREE.WebGLRenderTarget | null) => {
      gl.setRenderTarget(target)
      const done = gl.compileAsync(scene, new THREE.PerspectiveCamera())
      gl.setRenderTarget(null)
      return done
    }
    void Promise.all([compile(null), compile(mixer.a)]).then(() => {
      if (!live) return
      rehearsal.current = ['ship', 'tunnel', 'inside']
      invalidate()
    })
    return () => { live = false }
  }, [homeNeeded, gl, scene, mixer, invalidate])

  // one last picture when the scene comes to rest
  const settled = useStage((s) => s.settled)
  useEffect(() => void invalidate(), [settled, invalidate])

  useFrame((state, delta) => {
    // a hidden tab pauses the loop; do not jump when it comes back
    const dt = Math.min(delta, 0.05)
    const calm = still.matches
    now.time += dt
    const k = 1 - Math.exp(-config.motion.damping * dt)
    now.mx += ((calm ? 0 : mouse.x) - now.mx) * k
    now.my += ((calm ? 0 : mouse.y) - now.my) * k

    // steadily slow frames lower the resolution one step; long gaps are pauses, not slowness
    if (!calm && delta < 0.25) {
      now.slow = Math.max(0, now.slow + (delta > 1 / 45 ? delta : -delta * 2))
      if (now.slow > 2.5) { now.slow = 0; onSlow() }
    }

    const camera = state.camera as THREE.PerspectiveCamera
    gl.getDrawingBufferSize(now.size)
    camera.aspect = now.size.x / now.size.y
    const { place, hover } = useStage.getState()
    const wk = calm ? 1 : 1 - Math.exp(-config.motion.wake * dt)

    now.awake += ((place === 'ship' && hover === 'ship' ? 1 : 0) - now.awake) * wk
    view.eased += (view.stop - view.eased) * (calm ? 1 : 1 - Math.exp(-config.inside.follow * dt))
    if (Math.abs(view.stop - view.eased) < 0.0004) view.eased = view.stop

    const draw = (name: PlaceName, target: THREE.WebGLRenderTarget | null, stop = view.eased) => {
      const p = places.get(name)
      if (!p) return
      now.reveal[name] = calm || jump.mode === 'arrive' ? 1 : Math.min(1, now.reveal[name] + dt / config.motion.drawIn)
      const frame: Frame = {
        time: now.time, dt, mx: now.mx, my: now.my, size: now.size, dpr: gl.getPixelRatio(),
        awake: now.awake,
        stop,
        reveal: 1 - Math.pow(1 - now.reveal[name], 2),
      }
      camera.far = 90
      p.prepare(camera, frame)
      camera.updateProjectionMatrix()
      for (const [n, q] of places) q.group.visible = n === name
      gl.setRenderTarget(target)
      gl.render(scene, camera)
    }

    const fit = () => { for (const t of [mixer.a, mixer.b]) if (t.width !== now.size.x || t.height !== now.size.y) t.setSize(now.size.x, now.size.y) }

    // one place per frame, and never while something else moves; a jump that waits for the rooms lets it finish
    if (rehearsal.current && !fade.from && !flight.t && (!jump.mode || jump.mode === 'tunnel')) {
      const next = rehearsal.current.shift()
      if (next) {
        const before = now.reveal[next]
        fit()
        draw(next, next === 'inside' ? mixer.b : mixer.a)
        now.reveal[next] = before
        invalidate()
      } else {
        rehearsal.current = null
        insideReady()
      }
    }

    /** Draws two places and joins them: 0 mixes, 1 adds the second, 2 opens the second inside the first. */
    const join = (how: 0 | 1 | 2, a: PlaceName, b: PlaceName, stopA?: number) => {
      fit()
      draw(a, mixer.a, stopA)
      draw(b, mixer.b)
      gl.setRenderTarget(null)
      const u = mixer.material.uniforms
      u.uJoin.value = how
      u.uT.value = fade.t
      u.uAspect.value = camera.aspect
      u.uHole.value = how === 2 ? jumpHole() : 1
      gl.render(mixer.scene, mixer.camera)
    }
    if (jump.mode === 'charge') draw('ship', null)
    else if (jump.mode === 'leave') join(1, 'ship', 'tunnel')
    else if (jump.mode === 'tunnel') draw('tunnel', null)
    else if (jump.mode === 'arrive') join(2, 'tunnel', 'inside')
    else if (fade.from) join(0, fade.from, place, fade.from === 'inside' && place === 'inside' ? fade.fromStop : undefined)
    else draw(place, null)
  }, 1)
  return null
}

export default function Stage() {
  const [calm, setCalm] = useState(still.matches)
  const [step, setStep] = useState(0)
  useEffect(() => {
    const change = () => setCalm(still.matches)
    still.addEventListener('change', change)
    return () => still.removeEventListener('change', change)
  }, [])
  const limit = [2, 1.5, 1][step]
  const place = useStage((s) => s.place)
  const settled = useStage((s) => s.settled)
  const homeNeeded = useStage((s) => s.homeNeeded)
  const pointed = useStage((s) => s.hover !== null && s.hover !== 'ship')
  const resting = calm || (place === 'page' && settled)
  useEffect(() => {
    // behind a page the sky scrolls away with the heading
    const el = document.querySelector<HTMLElement>('.stage')
    const follow = () => { if (el) el.style.transform = place === 'page' && window.scrollY ? `translateY(${-window.scrollY}px)` : '' }
    follow()
    window.addEventListener('scroll', follow, { passive: true })
    return () => window.removeEventListener('scroll', follow)
  }, [place])
  return (
    <Canvas
      className="stage"
      data-cursor={pointed ? 'Enter' : undefined}
      flat
      dpr={Math.min(window.devicePixelRatio, limit)}
      // on pages and with reduced motion nothing moves by itself, so nothing is drawn until something changes
      frameloop={resting ? 'demand' : 'always'}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      camera={{ near: 0.5, far: 80 }}
      onCreated={({ gl }) => gl.setClearColor('#000', 1)}
    >
      <PageSky />
      {homeNeeded && <><Ship /><Tunnel /><Inside /></>}
      <Director homeNeeded={homeNeeded} onSlow={() => setStep((s) => Math.min(2, s + 1))} />
    </Canvas>
  )
}
