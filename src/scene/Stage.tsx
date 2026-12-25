import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useState } from 'react'
import * as THREE from 'three'
import { mouse, still } from '../state/input'
import { fade, useStage, wake, type PlaceName } from '../state/stage'
import { Observatory } from './observatory/Observatory'
import { PageSky } from './PageSky'
import { places, type Frame } from './place'
import { config } from './scene.config'
import { Ship } from './ship/Ship'

/** Mixes two finished pictures during a crossfade. */
function makeMixer() {
  const target = () => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 })
  const a = target()
  const b = target()
  const material = new THREE.ShaderMaterial({
    uniforms: { uA: { value: a.texture }, uB: { value: b.texture }, uT: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: /* glsl */ `
      uniform sampler2D uA, uB; uniform float uT; varying vec2 vUv;
      void main() {
        // mixed as seen on screen, so neither picture dips or flashes half way
        vec3 a = pow(max(texture2D(uA, vUv).rgb, 0.0), vec3(1.0 / 2.2));
        vec3 b = pow(max(texture2D(uB, vUv).rgb, 0.0), vec3(1.0 / 2.2));
        gl_FragColor = vec4(pow(mix(a, b, uT), vec3(2.2)), 1.0);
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
      awake: { ship: 0, observatory: 0, page: 0 } as Record<PlaceName, number>,
      reveal: { ship: 0, observatory: 0, page: 1 } as Record<PlaceName, number>,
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

    const draw = (name: PlaceName, target: THREE.WebGLRenderTarget | null) => {
      const p = places.get(name)
      if (!p) return
      const want = name === place && hover ? 1 : 0
      now.awake[name] += (want - now.awake[name]) * wk
      now.reveal[name] = calm ? 1 : Math.min(1, now.reveal[name] + dt / config.motion.drawIn)
      const frame: Frame = {
        time: now.time, dt, mx: now.mx, my: now.my, size: now.size, dpr: gl.getPixelRatio(),
        awake: now.awake[name],
        reveal: 1 - Math.pow(1 - now.reveal[name], 2),
      }
      p.prepare(camera, frame)
      camera.updateProjectionMatrix()
      for (const [n, q] of places) q.group.visible = n === name
      gl.setRenderTarget(target)
      gl.render(scene, camera)
    }

    if (fade.from) {
      for (const t of [mixer.a, mixer.b]) if (t.width !== now.size.x || t.height !== now.size.y) t.setSize(now.size.x, now.size.y)
      draw(fade.from, mixer.a)
      draw(place, mixer.b)
      gl.setRenderTarget(null)
      mixer.material.uniforms.uT.value = fade.t
      gl.render(mixer.scene, mixer.camera)
    } else draw(place, null)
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
      flat
      dpr={Math.min(window.devicePixelRatio, limit)}
      // on pages and with reduced motion nothing moves by itself, so nothing is drawn until something changes
      frameloop={resting ? 'demand' : 'always'}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      camera={{ near: 0.5, far: 80 }}
      onCreated={({ gl }) => gl.setClearColor('#000', 1)}
    >
      <PageSky />
      {homeNeeded && <><Ship /><Observatory /></>}
      <Director onSlow={() => setStep((s) => Math.min(2, s + 1))} />
    </Canvas>
  )
}
