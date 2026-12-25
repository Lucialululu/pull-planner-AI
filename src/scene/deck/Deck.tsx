import { useLayoutEffect, useMemo, useRef } from 'react'
import { useNavigate } from 'react-router'
import * as THREE from 'three'
import { still } from '../../state/input'
import { heroEnd, NAV, SPOTS } from '../../state/spots'
import { flight, jump, useStage, type View } from '../../state/stage'
import { makeCosmosMaterial, syncCosmosMaterial } from '../cosmos/cosmosMaterial'
import { blackFill, makeLineMaterial, syncLineMaterial } from '../lines/lineMaterial'
import { places } from '../place'
import { config } from '../scene.config'
import { ARCHIVE, buildArchive } from './buildArchive'
import { BOARD, BOARDS, buildNews } from './buildNews'
import { buildUpcoming, TELESCOPE } from './buildObservatory'
import { buildQuarters, QUARTERS } from './buildQuarters'
import { buildShell } from './buildShell'
import { before, LEFT, RIGHT } from './plan'
import { Pictures } from './Pictures'

const { lerp, clamp, degToRad, radToDeg } = THREE.MathUtils
const left = before(LEFT, 0.1, 0.9), right = before(RIGHT, -0.4, 1.2)
type At = { x: number; z: number; turn: number }
/** For each part of the room: how it is built, where its light falls, what the mouse can hit and where its name stands. */
const PARTS: { build: () => ReturnType<typeof buildShell>; light: At; reach: number; box: [number, number, number]; name: [number, number, number] }[] = [
  { build: buildUpcoming, light: { x: TELESCOPE[0], z: TELESCOPE[1], turn: 0 }, reach: 4.4, box: [7.4, 5.4, 4.6], name: [TELESCOPE[0] + 0.5, 0, -1.55] },
  { build: buildNews, light: { x: -3.9, z: BOARD.z, turn: 0 }, reach: 4.2, box: [5.4, 5, 1.6], name: [-3.9, 0, -5.6] },
  { build: buildArchive, light: left, reach: 5.2, box: [9.6, 4.4, 2.2], name: [-8.1, 0, -2.6] },
  { build: buildQuarters, light: right, reach: 5.2, box: [9.6, 4.6, 2.8], name: [8.3, 0, -1.5] },
]
const VIEWS = ['home', ...SPOTS.map((s) => s.id)] as const

/** Names on the view of the whole room follow these window positions. */
export const tags = { at: SPOTS.map(() => ({ x: 0, y: 0, out: false })), moved: () => {} }

type Pose = { p: THREE.Vector3; t: THREE.Vector3; fov: number; near: number; far: number; drift: number; end: number }
const makePose = (): Pose => ({ p: new THREE.Vector3(), t: new THREE.Vector3(), fov: 40, near: 1, far: 2, drift: 0, end: 1 })

/** The camera for a view, in a window of w by h CSS pixels. */
function setPose(pose: Pose, view: View, w: number, h: number) {
  const c = config[VIEWS[view.spot]]
  pose.p.set(c.x, c.y, c.z)
  pose.t.set(c.targetX, c.targetY, c.targetZ)
  pose.end = heroEnd(view.page, w, h)
  // a picture narrower than the one it was composed for sees a wider angle, up to a point
  const wide = Math.max(1, c.aspect / (w / (pose.end - NAV)))
  pose.fov = Math.min(74, radToDeg(2 * Math.atan(Math.tan(degToRad(c.fov / 2)) * wide)))
  Object.assign(pose, { near: c.near, far: c.far, drift: c.drift })
}
function mixPose(a: Pose, b: Pose, k: number, out: Pose) {
  out.p.lerpVectors(a.p, b.p, k)
  out.t.lerpVectors(a.t, b.t, k)
  for (const key of ['fov', 'near', 'far', 'drift', 'end'] as const) out[key] = lerp(a[key], b[key], k)
}
const copyPose = (a: Pose, out: Pose) => mixPose(a, a, 0, out)

function useDeck() {
  return useMemo(() => {
    const t0 = performance.now()
    const shell = { built: buildShell(), lines: makeLineMaterial(), glass: makeCosmosMaterial('glass'), ember: makeCosmosMaterial('glow', [0.55, 1, -1]) }
    const parts = PARTS.map(({ build, reach }) => ({
      built: build(),
      lines: makeLineMaterial(),
      glass: makeCosmosMaterial('glass'),
      ember: makeCosmosMaterial('glow', [0.55, 1, -1]),
      floor: makeCosmosMaterial('glow', [0.13, reach, 1]),
      floorShape: new THREE.PlaneGeometry(reach * 2, reach * 2).rotateX(-Math.PI / 2).translate(0, 0, -reach * 0.55),
      awake: 0,
      level: 1,
      art: { value: 1 },
    }))
    if (import.meta.env.DEV) console.info(`room: ${[shell, ...parts].reduce((n, r) => n + r.built.segments, 0)} line segments, built in ${Math.round(performance.now() - t0)} ms`)
    return { shell, parts }
  }, [])
}

/** The room inside the ship. */
export function Deck() {
  const group = useRef<THREE.Group>(null!)
  const { shell, parts } = useDeck()

  useLayoutEffect(() => {
    for (const m of [shell.lines, ...parts.map((r) => r.lines)]) m.uniforms.uRevealY.value.set(-0.6, 6.2)
    const goal = makePose(), from = makePose(), now = makePose()
    const back = new THREE.Vector3(), tag = new THREE.Vector3()

    places.set('inside', {
      group: group.current,
      prepare(camera, f) {
        const c = config.deck
        const w = f.size.x / f.dpr, h = f.size.y / f.dpr
        setPose(goal, f.view, w, h)
        if (flight.start) {
          flight.start = false
          copyPose(now, from)
        }
        if (flight.t < 1) {
          mixPose(from, goal, flight.t, now)
          // a little higher and wider on the way, so it feels like flying and not like sliding
          const arc = Math.sin(Math.PI * flight.t)
          now.p.y += 0.25 * arc
          now.fov += 5 * arc
        } else copyPose(goal, now)

        // out of the tunnel: the room begins as a point far ahead and slows down into place
        const arriving = jump.mode === 'arrive'
        const away = arriving ? Math.pow(1 - jump.open, 3) * 260 : 0
        const drift = now.drift * (arriving ? jump.open : 1)
        camera.position.copy(now.p)
        if (away > 0) camera.position.addScaledVector(back.subVectors(now.p, now.t).normalize(), away)
        camera.position.x += f.mx * drift
        camera.position.y += f.my * drift * 0.5
        camera.lookAt(now.t.x + f.mx * 0.12, now.t.y, now.t.z)
        camera.far = 90 + away
        // the picture is composed for the part of the window between the navigation and the text
        camera.fov = now.fov
        camera.aspect = w / (now.end - NAV)
        camera.setViewOffset(w, now.end - NAV, 0, -NAV, w, h)

        const { hover, view } = useStage.getState()
        const time = still.matches ? 0 : f.time
        const ease = (speed: number) => (still.matches ? 1 : 1 - Math.exp(-speed * f.dt))
        const sync = (m: THREE.ShaderMaterial) => {
          syncCosmosMaterial(m, f.dpr)
          m.uniforms.uTime.value = time * config.cosmos.drift * 3
        }
        const near = now.near + away, far = now.far + away
        syncLineMaterial(shell.lines, near, far, c.lift, f)
        shell.lines.uniforms.uReveal.value = f.reveal
        for (const m of [shell.glass, shell.ember]) sync(m)
        shell.glass.uniforms.uGain.value = config.cosmos.gain * lerp(c.glass, c.glassAwake, parts[0].awake) * f.reveal
        shell.ember.uniforms.uGain.value = c.ember * 0.8 * f.reveal
        const news = hover === 'official' || hover === 'leaks'
        parts.forEach((r, i) => {
          const pointed = hover === SPOTS[i].id || (i === 1 && news)
          r.awake += ((pointed ? 1 : 0) - r.awake) * ease(config.motion.wake)
          // the part I look at is bright, the ones beside it step back
          const others = (hover && hover !== 'ship' && !pointed) || (view.spot && view.spot !== i + 1 && !pointed)
          r.level += ((others ? c.others : 1) - r.level) * ease(c.settle)
          syncLineMaterial(r.lines, near, far, c.lift, f)
          r.lines.uniforms.uReveal.value = f.reveal
          r.lines.uniforms.uGain.value = r.level * (1 + c.boost * r.awake)
          for (const m of [r.glass, r.ember, r.floor]) sync(m)
          const show = r.level * f.reveal
          r.art.value = show
          r.glass.uniforms.uGain.value = config.cosmos.gain * 1.5 * lerp(c.glass, c.glassAwake, r.awake) * show
          r.ember.uniforms.uGain.value = lerp(c.ember, c.emberAwake, r.awake) * show
          r.floor.uniforms.uGain.value = config.cosmos.gain * lerp(c.floor, c.floorAwake, r.awake) * show
        })

        if (!view.page) {
          camera.updateProjectionMatrix()
          camera.updateMatrixWorld()
          PARTS.forEach(({ name }, i) => {
            tag.set(...name).project(camera)
            const x = ((tag.x + 1) / 2) * w
            tags.at[i].x = clamp(x, 84, w - 96)
            // in a narrow window some parts are out of sight; the list below still leads to them
            tags.at[i].out = Math.abs(x - tags.at[i].x) > 60
            tags.at[i].y = ((1 - tag.y) / 2) * h
          })
          tags.moved()
        }
      },
    })
    return () => void places.delete('inside')
  }, [shell, parts])

  const navigate = useNavigate()
  const { point } = useStage.getState()
  type Hit = { stopPropagation: () => void }
  /** What a part does under the mouse. The one I already look at does nothing. */
  const hit = (i: number, what: string, path: string) => {
    const here = () => {
      const s = useStage.getState()
      return s.place === 'inside' && s.settled && (s.view.spot !== i + 1 || what !== SPOTS[i].id)
    }
    return {
      onPointerOver: (e: Hit) => { e.stopPropagation(); if (here()) point(what) },
      onPointerOut: () => point(null),
      onClick: (e: Hit) => { e.stopPropagation(); if (here()) void navigate(path) },
    }
  }

  return (
    <group ref={group}>
      <mesh geometry={shell.built.panes.glass} material={shell.glass} renderOrder={-5} raycast={() => null} />
      <mesh geometry={shell.built.fill} material={blackFill} frustumCulled={false} raycast={() => null} />
      <mesh geometry={shell.built.panes.ember} material={shell.ember} frustumCulled={false} raycast={() => null} />
      <mesh geometry={shell.built.lines} material={shell.lines} frustumCulled={false} renderOrder={10} raycast={() => null} />
      {parts.map((r, i) => {
        const { light, box } = PARTS[i]
        return (
          <group key={SPOTS[i].id}>
            {r.built.panes.glass && <mesh geometry={r.built.panes.glass} material={r.glass} renderOrder={-5} raycast={() => null} />}
            <mesh geometry={r.built.fill} material={blackFill} frustumCulled={false} raycast={() => null} />
            {r.built.panes.ember && <mesh geometry={r.built.panes.ember} material={r.ember} raycast={() => null} />}
            <mesh geometry={r.built.lines} material={r.lines} frustumCulled={false} renderOrder={10} raycast={() => null} />
            <group position={[light.x, 0, light.z]} rotation-y={light.turn}>
              <mesh geometry={r.floorShape} material={r.floor} position={[0, 0.003, PARTS[i].reach * 0.6]} renderOrder={5} raycast={() => null} />
              <mesh visible={false} position-y={box[1] / 2} {...hit(i, SPOTS[i].id, SPOTS[i].path)}><boxGeometry args={box} /></mesh>
            </group>
          </group>
        )
      })}
      {BOARDS.map(({ x }, side) => (
        <mesh key={x} visible={false} position={[x, (BOARD.y + BOARD.h / 2) * BOARD.scale, BOARD.z + 1]} {...hit(1, side ? 'leaks' : 'official', side ? '/news/leaks' : '/news/official')}>
          <boxGeometry args={[BOARD.w * BOARD.scale, BOARD.h * BOARD.scale, 0.1]} />
        </mesh>
      ))}
      <Pictures slots={ARCHIVE} pick="newest" level={parts[2].art} />
      <Pictures slots={QUARTERS} pick="mine" level={parts[3].art} />
    </group>
  )
}
