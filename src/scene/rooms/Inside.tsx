import { useLayoutEffect, useMemo, useRef } from 'react'
import { useNavigate } from 'react-router'
import * as THREE from 'three'
import { still } from '../../state/input'
import { CENTRES, ROOMS } from '../../state/rooms'
import { enter, flight, jump, useStage } from '../../state/stage'
import { makeCosmosMaterial, syncCosmosMaterial } from '../cosmos/cosmosMaterial'
import { Sketch } from '../lines/Sketch'
import { blackFill, makeLineMaterial, syncLineMaterial } from '../lines/lineMaterial'
import { places } from '../place'
import { config } from '../scene.config'
import { BAY, GATE, hull } from './bay'
import { ARCHIVE, buildArchive } from './buildArchive'
import { BOARD, BOARDS, buildNews } from './buildNews'
import { buildObservatory, PIVOT } from './buildObservatory'
import { buildQuarters, QUARTERS, QUARTERS_GATE } from './buildQuarters'
import { Pictures } from './Pictures'

const BUILD = [buildObservatory, buildNews, buildArchive, buildQuarters]
/** Where the light on the floor comes from, and what the camera flies through on the way to a page. */
const LIGHT = [0, 0, 0, QUARTERS_GATE]
const THROUGH = LIGHT.map((x, i) => (i ? [x, (GATE.low + GATE.high) / 2, -3.08] : [-3.4, 3.15, -3.55]))
const { lerp, clamp, smoothstep } = THREE.MathUtils

/** Names of the rooms on the view of the whole ship follow these window positions. */
export const tags = { at: ROOMS.map(() => ({ x: 0, y: 0 })), moved: () => {} }

/** Camera for one stop: 0 is the whole ship, then the rooms. Returns the distances over which lines fade. */
function pose(stop: number, aspect: number, p: THREE.Vector3, t: THREE.Vector3): [number, number] {
  const wide = Math.max(1, 1.6 / aspect)
  if (stop === 0) {
    const o = config.overview
    t.set(o.targetX, o.targetY, o.targetZ)
    p.set(o.x, o.y, o.z).sub(t).multiplyScalar(wide ** 1.12).add(t)
    return [o.near * wide, o.far * wide]
  }
  const c = config.inside
  const { half } = ROOMS[stop - 1]
  const back = wide * Math.max(1, half / 5.4)
  // in a tall window there is room above and below, so the drawing moves to the middle
  const side = clamp((aspect - 0.9) / 0.5, 0, 1)
  p.set(CENTRES[stop - 1] + c.cameraX * side, c.cameraY, c.cameraZ * back)
  t.set(CENTRES[stop - 1] + c.targetX * side, c.targetY - (1 - side) * 1.2, c.targetZ)
  return [c.near * back, c.far * back]
}

function useRooms() {
  return useMemo(() => {
    const t0 = performance.now()
    const s = new Sketch()
    hull(s)
    const shared = { built: s.build(), lines: makeLineMaterial(), ember: makeCosmosMaterial('glow', [0.55, 1, -1]) }
    const rooms = BUILD.map((build, i) => ({
      built: build(),
      lines: makeLineMaterial(),
      glass: makeCosmosMaterial('glass'),
      ember: makeCosmosMaterial('glow', [0.55, 1, -1]),
      floor: makeCosmosMaterial('glow', [0.13, i ? 3.6 : 5.6, 1]),
      floorShape: new THREE.PlaneGeometry(ROOMS[i].half * 2, BAY.front + 2.7).rotateX(-Math.PI / 2).translate(-LIGHT[i], 0, (BAY.front - 2.7) / 2),
      awake: 0,
      art: { value: 1 },
    }))
    if (import.meta.env.DEV) console.info(`rooms: ${[shared, ...rooms].reduce((n, r) => n + r.built.segments, 0)} line segments, built in ${Math.round(performance.now() - t0)} ms`)
    return { shared, rooms, sky: makeCosmosMaterial('sky', [0, 1, 0]) }
  }, [])
}

/** The four rooms inside the ship. */
export function Inside() {
  const group = useRef<THREE.Group>(null!)
  const parts = useRef<(THREE.Group | null)[]>([])
  const { shared, rooms, sky } = useRooms()

  useLayoutEffect(() => {
    for (const m of [shared.lines, ...rooms.map((r) => r.lines)]) m.uniforms.uRevealY.value.set(-0.6, 5.6)
    const pos = new THREE.Vector3(), target = new THREE.Vector3(), p2 = new THREE.Vector3(), t2 = new THREE.Vector3(), tag = new THREE.Vector3()

    places.set('inside', {
      group: group.current,
      prepare(camera, f) {
        const c = config.inside
        const aspect = f.size.x / f.size.y
        const stop = clamp(f.stop, 0, 4)
        const a = Math.floor(stop), b = Math.min(4, a + 1), k = stop - a
        const [n0, f0] = pose(a, aspect, pos, target)
        const [n1, f1] = pose(b, aspect, p2, t2)
        pos.lerp(p2, k)
        target.lerp(t2, k)
        let near = lerp(n0, n1, k), far = lerp(f0, f1, k)
        camera.fov = lerp(config.overview.fov, c.fov, Math.min(1, stop))

        // into or out of a page: straight through the gate of the room
        const fly = flight.t
        if (fly > 0) {
          const [gx, gy, gz] = THROUGH[flight.room]
          const x = CENTRES[flight.room] + gx
          pos.lerp(p2.set(x, gy, gz + 0.62), fly)
          target.lerp(t2.set(x, gy, gz - 12), smoothstep(fly, 0, 0.75))
          camera.fov += 16 * Math.sin(Math.PI * Math.min(1, fly))
          near = lerp(near, 4, fly)
          far = lerp(far, 16, fly)
        }
        // out of the tunnel: the rooms begin as a point far ahead and slow down into place
        const arriving = jump.mode === 'arrive'
        const away = arriving ? Math.pow(1 - jump.open, 3) * 260 : 0
        if (away > 0) {
          pos.addScaledVector(p2.subVectors(pos, target).normalize(), away)
          near += away
          far += away
        }
        const drift = (1 - fly) * (arriving ? jump.open : 1)
        camera.far = Math.max(90, far * 1.5) // a narrow window looks from further away
        camera.position.set(pos.x + f.mx * config.motion.driftX * drift, pos.y + f.my * config.motion.driftY * drift, pos.z)
        camera.lookAt(target.x + f.mx * 0.12 * drift, target.y, target.z)

        const { hover } = useStage.getState()
        const time = still.matches ? 0 : f.time
        const wk = still.matches ? 1 : 1 - Math.exp(-config.motion.wake * f.dt)
        const overview = clamp(1 - stop, 0, 1)
        const sync = (m: THREE.ShaderMaterial) => {
          syncCosmosMaterial(m, f.dpr)
          m.uniforms.uTime.value = time * config.cosmos.drift * 3
        }
        syncLineMaterial(shared.lines, near, far, c.lift, f)
        shared.lines.uniforms.uReveal.value = f.reveal
        sync(shared.ember)
        shared.ember.uniforms.uGain.value = c.ember * 0.8 * f.reveal
        rooms.forEach((r, i) => {
          const pointed = hover === ROOMS[i].id || (i === 1 && (hover === 'official' || hover === 'leaks')) || (fly > 0 && flight.room === i)
          r.awake += ((pointed ? 1 : 0) - r.awake) * wk
          // the room I am in is bright, the ones beside it step back
          const level = lerp(c.others, 1, Math.max(overview, smoothstep(1 - Math.abs(stop - 1 - i), 0, 1)))
          const part = parts.current[i]
          if (part) part.visible = overview > 0 || Math.abs(CENTRES[i] - camera.position.x) < 20
          syncLineMaterial(r.lines, near, far, c.lift, f)
          r.lines.uniforms.uReveal.value = f.reveal
          r.lines.uniforms.uGain.value = level * (1 + c.boost * r.awake)
          for (const m of [r.glass, r.ember, r.floor]) sync(m)
          const show = level * f.reveal
          r.art.value = lerp(0.12, 1, (level - c.others) / (1 - c.others)) * f.reveal
          r.glass.uniforms.uGain.value = config.cosmos.gain * (i ? c.gate : 1) * lerp(c.glass, c.glassAwake, r.awake) * show
          r.ember.uniforms.uGain.value = lerp(c.ember, c.emberAwake, r.awake) * show
          r.floor.uniforms.uGain.value = config.cosmos.gain * lerp(c.floor, c.floorAwake, r.awake) * show
        })

        // on the view of the whole ship the hull hangs in space
        sky.visible = overview > 0
        if (overview > 0) {
          const o = config.overview
          sync(sky)
          sky.uniforms.uAspect.value = aspect
          sky.uniforms.uCenter.value.set(o.hazeX, o.hazeY)
          sky.uniforms.uFade.value.y = o.hazeSize * Math.min(1, aspect * 0.85)
          sky.uniforms.uHaze.value = o.haze * overview * f.reveal
          sky.uniforms.uStars.value *= overview * f.reveal
          camera.updateProjectionMatrix()
          camera.updateMatrixWorld()
          tags.at.forEach((t, i) => {
            tag.set(CENTRES[i], -0.34, BAY.front).project(camera)
            t.x = ((tag.x + 1) / 2) * (f.size.x / f.dpr)
            t.y = ((1 - tag.y) / 2) * (f.size.y / f.dpr)
          })
          tags.moved()
        }
      },
    })
    return () => void places.delete('inside')
  }, [shared, rooms, sky])

  const navigate = useNavigate()
  const { point } = useStage.getState()
  const usable = () => {
    const s = useStage.getState()
    return s.place === 'inside' && s.settled
  }
  type Hit = { stopPropagation: () => void }
  const over = (what: string) => (e: Hit) => {
    e.stopPropagation()
    if (usable()) point(what)
  }
  // a room far off is walked to, the one I stand in is entered
  const click = (i: number, path: string) => (e: Hit) => {
    e.stopPropagation()
    if (!usable()) return
    if (useStage.getState().stop === i + 1) enter(i, () => void navigate(path))
    else window.scrollTo({ top: (i + 1) * window.innerHeight, behavior: still.matches ? 'instant' : 'smooth' })
  }

  return (
    <group ref={group}>
      <mesh material={sky} frustumCulled={false} renderOrder={-10} raycast={() => null}><planeGeometry args={[2, 2]} /></mesh>
      <mesh geometry={shared.built.fill} material={blackFill} frustumCulled={false} />
      <mesh geometry={shared.built.panes.ember} material={shared.ember} frustumCulled={false} />
      <mesh geometry={shared.built.lines} material={shared.lines} frustumCulled={false} renderOrder={10} raycast={() => null} />
      {rooms.map((r, i) => (
        <group key={ROOMS[i].id} ref={(g) => { parts.current[i] = g }} position-x={CENTRES[i]}>
          <mesh geometry={r.built.panes.glass} material={r.glass} renderOrder={-5} />
          <mesh geometry={r.built.fill} material={blackFill} frustumCulled={false} />
          <mesh geometry={r.built.panes.ember} material={r.ember} />
          {/* light from the window or the gate, on the floor */}
          <mesh geometry={r.floorShape} material={r.floor} position={[LIGHT[i], 0.002, 0]} renderOrder={5} />
          {i === 0 && <mesh geometry={stageShape} material={r.floor} position={[PIVOT.x, 0.124, PIVOT.z]} renderOrder={5} dispose={null} />}
          <mesh geometry={r.built.lines} material={r.lines} frustumCulled={false} renderOrder={10} raycast={() => null} />
          <mesh visible={false} position={[0, 2.6, -0.5]} onPointerOver={over(ROOMS[i].id)} onPointerOut={() => point(null)} onClick={click(i, ROOMS[i].path)}>
            <boxGeometry args={[ROOMS[i].half * 2, 5.2, 5.5]} />
          </mesh>
          {i === 1 && BOARDS.map(({ x }, side) => (
            <mesh key={x} visible={false} position={[x, BOARD.y + BOARD.h / 2, 2.4]} onPointerOver={over(side ? 'leaks' : 'official')} onPointerOut={() => point(null)} onClick={click(1, side ? '/news/leaks' : '/news/official')}>
              <boxGeometry args={[BOARD.w, BOARD.h, 0.1]} />
            </mesh>
          ))}
        </group>
      ))}
      <group position-x={CENTRES[2]}><Pictures slots={ARCHIVE} pick="newest" level={rooms[2].art} /></group>
      <group position-x={CENTRES[3]}><Pictures slots={QUARTERS} pick="mine" level={rooms[3].art} /></group>
    </group>
  )
}

const stageShape = new THREE.CircleGeometry(2.04, 80).rotateX(-Math.PI / 2)
