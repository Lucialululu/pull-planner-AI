import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { mouse, still } from '../state/input'
import { pageTop } from '../state/spots'
import { fade, flight, insideReady, jump, useStage, wake, type PlaceName, type View } from '../state/stage'
import { Tunnel } from './jump/Tunnel'
import { places, type Frame } from './place'
import { Deck } from './Deck'
import { config } from './scene.config'
import { Ship } from './ship/Ship'

/**
 * Joins two finished pictures. A crossfade mixes them. During the jump the first is
 * drawn out from its middle, as if it rushed past, and the light lines run over it.
 */
function makeMixer() {
  const target = () => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 })
  const a = target()
  const b = target()
  const material = new THREE.ShaderMaterial({
    uniforms: { uA: { value: a.texture }, uB: { value: b.texture }, uT: { value: 0 }, uJump: { value: 0 }, uSmear: { value: 0 }, uShow: { value: 1 }, uGrainSize: { value: 1 } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: /* glsl */ `
      uniform sampler2D uA, uB; uniform float uT, uJump, uSmear, uShow, uGrainSize; varying vec2 vUv;
      float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      void main() {
        vec3 a = vec3(0.0);
        if (uSmear > 0.001) {
          // every point becomes a line towards the middle; the grain hides the steps
          vec2 away = vUv - 0.5;
          float jitter = hash(floor(gl_FragCoord.xy / uGrainSize));
          for (int i = 0; i < 12; i++) a += texture2D(uA, 0.5 + away * (1.0 - uSmear * (float(i) + jitter) / 12.0)).rgb;
          a /= 12.0;
        } else a = texture2D(uA, vUv).rgb;
        // mixed as seen on screen, so neither picture dips or flashes half way
        a = pow(max(a, 0.0), vec3(1.0 / 2.2));
        vec3 b = pow(max(texture2D(uB, vUv).rgb, 0.0), vec3(1.0 / 2.2));
        vec3 c = uJump > 0.5 ? max(a * uShow, b) : mix(a, b, uT);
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
function Director({ onSlow }: { onSlow: () => void }) {
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  const invalidate = useThree((s) => s.invalidate)
  const mixer = useMemo(makeMixer, [])
  const now = useMemo(
    () => ({
      time: 0, mx: 0, my: 0, slow: 0,
      awake: 0,
      reveal: { ship: 0, inside: 0, tunnel: 1 } as Record<PlaceName, number>,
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
  const rehearsal = useRef<[PlaceName, View?][] | null>(null)
  useEffect(() => {
    let live = true
    // each place is compiled on its own, or the lamps of the rooms would count for everything
    const compile = async (target: THREE.WebGLRenderTarget | null) => {
      const camera = new THREE.PerspectiveCamera()
      for (const [n, q] of places) q.group.visible = n !== 'inside'
      gl.setRenderTarget(target)
      const done = [...places].filter(([n]) => n !== 'inside').map(([, q]) => gl.compileAsync(q.group, camera, scene))
      gl.setRenderTarget(null)
      await Promise.all(done)
    }
    const warm = () => {
      for (const [n, q] of places) q.group.visible = n === 'inside'
      return places.get('inside')?.warm?.(gl, scene, new THREE.PerspectiveCamera())
    }
    void Promise.all([compile(null), compile(mixer.a), warm()]).then(() => {
      if (!live) return
      rehearsal.current = [['ship'], ['tunnel'], ['inside', { spot: null, page: false }], ['inside', { spot: 'upcoming', page: true }]]
      invalidate()
    })
    return () => { live = false }
  }, [gl, scene, mixer, invalidate])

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
    const { place, hover, view } = useStage.getState()
    const wk = calm ? 1 : 1 - Math.exp(-config.motion.wake * dt)

    now.awake += ((place === 'ship' && hover === 'ship' ? 1 : 0) - now.awake) * wk

    const draw = (name: PlaceName, target: THREE.WebGLRenderTarget | null, seen: View = view) => {
      const p = places.get(name)
      if (!p) return
      now.reveal[name] = calm || jump.mode === 'arrive' ? 1 : Math.min(1, now.reveal[name] + dt / config.motion.drawIn)
      const frame: Frame = {
        time: now.time, dt, mx: now.mx, my: now.my, size: now.size, dpr: gl.getPixelRatio(),
        awake: now.awake,
        view: seen,
        reveal: 1 - Math.pow(1 - now.reveal[name], 2),
      }
      camera.near = 0.5
      camera.far = 90
      camera.clearViewOffset()
      camera.aspect = now.size.x / now.size.y
      p.prepare(camera, frame)
      camera.updateProjectionMatrix()
      for (const [n, q] of places) q.group.visible = n === name
      if (p.draw) return p.draw(gl, scene, camera, target)
      gl.setRenderTarget(target)
      gl.render(scene, camera)
    }

    const fit = () => { for (const t of [mixer.a, mixer.b]) if (t.width !== now.size.x || t.height !== now.size.y) t.setSize(now.size.x, now.size.y) }

    // one place per frame, and never while something else moves; a jump that waits for the room lets it finish
    if (rehearsal.current && !fade.from && flight.t === 1 && (!jump.mode || jump.mode === 'tunnel')) {
      const next = rehearsal.current.shift()
      if (next) {
        const [name, seen] = next, before = now.reveal[name]
        fit()
        draw(name, name === 'inside' ? mixer.b : mixer.a, seen)
        now.reveal[name] = before
        invalidate()
      } else {
        // the joining itself too; the real picture is drawn over it right away
        gl.setRenderTarget(null)
        gl.render(mixer.scene, mixer.camera)
        rehearsal.current = null
        insideReady()
      }
    }

    if (jump.mode === 'dissolve') now.reveal.ship = 0

    /** Draws two places and joins them. With `rush` the first is drawn out by that much, shows as much as `shown`, and the second lies over it. */
    const join = (a: PlaceName, b: PlaceName, viewA?: View, rush?: number, shown = 1) => {
      fit()
      draw(a, mixer.a, viewA)
      draw(b, mixer.b)
      gl.setRenderTarget(null)
      const u = mixer.material.uniforms
      u.uT.value = fade.t
      u.uJump.value = rush === undefined ? 0 : 1
      u.uSmear.value = rush ?? 0
      u.uShow.value = shown
      u.uGrainSize.value = Math.max(1, Math.round(config.cosmos.grainSize * gl.getPixelRatio()))
      gl.render(mixer.scene, mixer.camera)
    }
    const { smoothstep } = THREE.MathUtils
    if (jump.mode === 'charge') draw('ship', null)
    else if (jump.mode === 'leave') join('ship', 'tunnel', undefined, config.jump.smear * jump.leave * jump.leave)
    else if (jump.mode === 'tunnel' || jump.mode === 'back') draw('tunnel', null)
    else if (jump.mode === 'emerge') join('ship', 'tunnel', undefined, config.jump.smear * 0.7 * Math.pow(1 - jump.emerge, 3), smoothstep(jump.emerge, 0, 0.35))
    else if (jump.mode === 'arrive' || jump.mode === 'dissolve') {
      const o = jump.open, sharp = smoothstep(o, 0.1, 0.8)
      join('inside', 'tunnel', undefined, config.jump.smear * 1.5 * (1 - sharp), smoothstep(o, 0, 0.5))
    }
    else if (fade.from) join(fade.from, place, fade.view)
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
  const away = useStage((s) => s.away)
  const resting = calm || away
  useEffect(() => {
    // the picture scrolls away with the page; once it is gone there is nothing to draw
    const follow = () => {
      const gone = window.scrollY > pageTop()
      if (gone !== useStage.getState().away) useStage.setState({ away: gone })
    }
    follow()
    window.addEventListener('scroll', follow, { passive: true })
    window.addEventListener('resize', follow)
    return () => {
      window.removeEventListener('scroll', follow)
      window.removeEventListener('resize', follow)
    }
  }, [])
  return (
    <Canvas
      className="stage"
      flat
      dpr={Math.min(window.devicePixelRatio, limit)}
      // out of sight, and with reduced motion, nothing is drawn until something changes
      frameloop={resting ? 'demand' : 'always'}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      camera={{ near: 0.5, far: 80 }}
      onCreated={({ gl }) => gl.setClearColor('#000', 1)}
    >
      <Ship />
      <Tunnel />
      <Deck />
      <Director onSlow={() => setStep((s) => Math.min(2, s + 1))} />
    </Canvas>
  )
}
