import { useLayoutEffect, useMemo, useRef } from 'react'
import { useThree } from '@react-three/fiber'
import { useNavigate } from 'react-router'
import * as THREE from 'three'
import { scrollToPage, still } from '../../state/input'
import { heroEnd, NAV, SPOTS } from '../../state/spots'
import { fade, flight, jump, takeDoor, useStage, type View } from '../../state/stage'
import { makeCosmosMaterial, syncCosmosMaterial } from '../cosmos/cosmosMaterial'
import { makeLineMaterial, syncLineMaterial } from '../lines/lineMaterial'
import type { Built } from '../lines/Sketch'
import { makeSurfaceMaterial, setLamps, syncSurface, throwShadows, type Beam, type Lamp } from '../lines/surfaceMaterial'
import { places } from '../place'
import { config } from '../scene.config'
import { buildLobby } from './buildLobby'
import { BOARD, BOARDS, buildNews } from './buildNews'
import { buildUpcoming } from './buildObservatory'
import { buildOffice, SCREENS, TERMINALS } from './buildOffice'
import { buildQuarters, QUARTERS } from './buildQuarters'
import { Pictures } from './Pictures'
import { LOBBY, placed, ROOMS, type Cone, type Sign } from './rooms'
import { coneShape, Signs } from './Signs'
import { Terminals } from './Terminals'

const { lerp, degToRad, radToDeg } = THREE.MathUtils
const VIEWS = ['home', ...SPOTS.map((s) => s.id)] as const
const PLACED = [new THREE.Matrix4(), ...ROOMS.map(placed)]
/** Letters on the two news boards. */
const TITLES: Sign[] = BOARDS.map(({ x, turn, text }) => {
  const left = -BOARD.w / 2 + 0.3
  return { text, turn, size: 0.34, side: 'left', at: [x + left * Math.cos(turn) + 0.012 * Math.sin(turn), BOARD.y + BOARD.h - 0.44, BOARD.z - left * Math.sin(turn) + 0.012 * Math.cos(turn)] }
})

type Pose = { p: THREE.Vector3; q: THREE.Quaternion; fov: number; near: number; far: number; drift: number; end: number }
const makePose = (): Pose => ({ p: new THREE.Vector3(), q: new THREE.Quaternion(), fov: 40, near: 1, far: 2, drift: 0, end: 1 })

const UP = new THREE.Vector3(0, 1, 0), look = new THREE.Matrix4(), target = new THREE.Vector3()
/** The camera for a view, in a window of w by h CSS pixels. */
function setPose(pose: Pose, view: View, w: number, h: number) {
  const c = config[VIEWS[view.spot]]
  pose.p.set(c.x, c.y, c.z).applyMatrix4(PLACED[view.spot])
  target.set(c.targetX, c.targetY, c.targetZ).applyMatrix4(PLACED[view.spot])
  pose.q.setFromRotationMatrix(look.lookAt(pose.p, target, UP))
  pose.end = heroEnd(w, h)
  // a picture narrower than the one it was composed for sees a wider angle, up to a point
  const wide = Math.max(1, c.aspect / (w / (pose.end - NAV)))
  pose.fov = Math.min(74, radToDeg(2 * Math.atan(Math.tan(degToRad(c.fov / 2)) * wide)))
  Object.assign(pose, { near: c.near, far: c.far, drift: c.drift })
}
/** Right in front of the door that leads back to the lobby. */
function setDoorPose(pose: Pose, view: View) {
  const { at, turn } = ROOMS[view.spot - 1].exit, off = 1.5
  pose.p.set(at[0] + Math.sin(turn) * off, 1.5, at[2] + Math.cos(turn) * off).applyMatrix4(PLACED[view.spot])
  target.set(at[0], 1.35, at[2]).applyMatrix4(PLACED[view.spot])
  pose.q.setFromRotationMatrix(look.lookAt(pose.p, target, UP))
}
function mixPose(a: Pose, b: Pose, k: number, out: Pose) {
  out.p.lerpVectors(a.p, b.p, k)
  out.q.slerpQuaternions(a.q, b.q, k)
  for (const key of ['fov', 'near', 'far', 'drift', 'end'] as const) out[key] = lerp(a[key], b[key], k)
}
const copyPose = (a: Pose, out: Pose) => mixPose(a, a, 0, out)

/** Everything one room is made of. The lobby is the first. */
function makeZone(built: Built, lamps: Lamp[], beam: Beam, cones: Cone[], signs: Sign[]) {
  const lines = makeLineMaterial(), surface = makeSurfaceMaterial()
  lines.uniforms.uRevealY.value.set(-0.6, 9)
  setLamps(surface, lamps)
  return {
    built, lines, surface, beam, signs,
    glass: makeCosmosMaterial('glass'),
    ember: makeCosmosMaterial('glow', [0.55, 1, -1]),
    cones: cones.map((c) => ({ at: c.at, shape: coneShape(c), material: makeCosmosMaterial('glow', [0.7, c.reach, 3]) })),
    awake: 0,
    level: 1,
    art: { value: 1 },
    light: { level: 1, on: 0 },
  }
}

function useDeck() {
  return useMemo(() => {
    const t0 = performance.now()
    const builders = [buildUpcoming, buildNews, buildOffice, buildQuarters]
    const zones = [makeZone(buildLobby(), LOBBY.lamps, LOBBY.beam, [], []), ...ROOMS.map((r, i) => makeZone(builders[i](), r.lamps, r.beam, r.cones, i === 1 ? TITLES : []))]
    const doors = ROOMS.map(({ glow }) => ({
      material: makeCosmosMaterial('glow', [0.13, glow.reach, 1]),
      shape: new THREE.PlaneGeometry(glow.reach * 2, glow.reach * 2).rotateX(-Math.PI / 2).translate(0, 0, -glow.reach * 0.55),
      light: { level: 1, on: 0 },
    }))
    if (import.meta.env.DEV) console.info(`rooms: ${zones.map((z) => z.built.segments).join(' + ')} line segments, built in ${Math.round(performance.now() - t0)} ms`)
    // the doors inside the rooms, each with its sign and the light on the floor before it
    const exits = ROOMS.map(({ exit: { at, turn } }) => ({
      sign: [{ text: 'Lobby', at: [at[0] + Math.sin(turn) * 0.02, 2.9, at[2] + Math.cos(turn) * 0.02], turn, size: 0.27 }] as Sign[],
      material: makeCosmosMaterial('glow', [0.13, 2.4, 1]),
      shape: new THREE.PlaneGeometry(4.8, 4.8).rotateX(-Math.PI / 2).translate(0, 0, -2.4 * 0.55),
      light: { level: 1, on: 0 },
    }))
    return { zones, doors, exits }
  }, [])
}
/** Which room a sign of the lobby belongs to. */
const signsOf = (i: number) => LOBBY.signs.filter((s) => (i === 3 ? s.text === 'My' || s.text === 'characters' : s.text === SPOTS[i].name))

/** The lobby and the four rooms behind its doorways. */
export function Deck() {
  const group = useRef<THREE.Group>(null!)
  const groups = useRef<(THREE.Group | null)[]>([])
  const { zones, doors, exits } = useDeck()
  const gl = useThree((s) => s.gl)

  // nothing in the rooms moves, so their shadows are drawn once
  useLayoutEffect(() => {
    const targets = zones.map((z) => throwShadows(gl, z.surface, z.beam, [z.built.fill]))
    return () => targets.forEach((t) => t.dispose())
  }, [gl, zones])

  useLayoutEffect(() => {
    const goal = makePose(), from = makePose(), now = makePose(), door = makePose()
    let start = 0 // the room the flight began in
    let last = 0
    const back = new THREE.Vector3(), way = new THREE.Vector3(), small = new THREE.Quaternion(), turn = new THREE.Euler(0, 0, 0, 'YXZ')
    const path = new THREE.CatmullRomCurve3([from.p, way, goal.p], false, 'centripetal')

    places.set('inside', {
      group: group.current,
      prepare(camera, f) {
        const c = config.deck
        const w = f.size.x / f.dpr, h = f.size.y / f.dpr
        const spot = f.view.spot
        setPose(goal, f.view, w, h)
        if (flight.start) {
          flight.start = false
          start = last
          copyPose(now, from)
        }
        const flying = flight.t < 1
        if (flying) {
          mixPose(from, goal, flight.t, now)
          const room = spot || start
          if (room && spot !== start) {
            // straight through the middle of the doorway
            path.points[1] = way.set(...ROOMS[room - 1].way)
            path.updateArcLengths()
            path.getPointAt(flight.t, now.p)
            now.fov += 5 * Math.sin(Math.PI * flight.t)
          }
        } else {
          copyPose(goal, now)
          if (fade.from && fade.door && f.view === fade.view && spot) {
            // the room I leave: a few steps towards its door while the lobby appears
            setDoorPose(door, f.view)
            now.p.lerp(door.p, fade.t * 0.62)
            now.q.slerp(door.q, Math.min(1, fade.t * 1.3))
          } else last = spot
        }
        // only what can be seen: from inside a room its own walls, from the lobby everything
        groups.current.forEach((g, i) => { if (g) g.visible = flying || spot === 0 || spot === i })

        // out of the tunnel: the lobby begins as a point far ahead and slows down into place
        const arriving = jump.mode === 'arrive'
        const away = arriving ? Math.pow(1 - jump.open, 3) * 260 : 0
        const drift = now.drift * (arriving ? jump.open : 1)
        camera.quaternion.copy(now.q)
        camera.position.copy(now.p).add(back.set(f.mx * drift, f.my * drift * 0.5, away).applyQuaternion(now.q))
        camera.quaternion.multiply(small.setFromEuler(turn.set(-f.my * drift * 0.02, f.mx * drift * 0.05, 0)))
        camera.far = 90 + away
        // the picture is composed for the part of the window between the navigation and the text
        camera.fov = now.fov
        camera.aspect = w / (now.end - NAV)
        camera.setViewOffset(w, now.end - NAV, 0, -NAV, w, h)

        const { hover } = useStage.getState()
        const time = still.matches ? 0 : f.time
        const ease = (speed: number) => (still.matches ? 1 : 1 - Math.exp(-speed * f.dt))
        const sync = (m: THREE.ShaderMaterial) => {
          syncCosmosMaterial(m, f.dpr)
          m.uniforms.uTime.value = time * config.cosmos.drift * 3
        }
        const near = now.near + away, far = now.far + away
        const pointing = SPOTS.findIndex((s) => s.id === hover) + 1
        zones.forEach((z, i) => {
          z.awake += ((i && pointing === i ? 1 : 0) - z.awake) * ease(config.motion.wake)
          // in the lobby the room I point at is bright and the others step back
          z.level += ((i && pointing && pointing !== i ? c.others : 1) - z.level) * ease(c.settle)
          const show = z.level * f.reveal
          syncLineMaterial(z.lines, near, far, c.lift, f)
          z.lines.uniforms.uReveal.value = f.reveal
          z.lines.uniforms.uGain.value = z.level * (1 + c.boost * z.awake)
          syncSurface(z.surface, near, far * 1.25, f.reveal * lerp(z.level, 1, 0.4) * (1 + 0.5 * z.awake), f.dpr)
          for (const m of [z.glass, z.ember]) sync(m)
          z.art.value = show
          z.light.level = show * 0.96
          z.glass.uniforms.uGain.value = config.cosmos.gain * lerp(c.glass, c.glassAwake, z.awake) * show
          z.ember.uniforms.uGain.value = lerp(c.ember, c.emberAwake, z.awake) * show
          for (const k of z.cones) { sync(k.material); k.material.uniforms.uGain.value = c.cone * show }
          if (!i) return
          const d = doors[i - 1]
          sync(d.material)
          d.material.uniforms.uGain.value = config.cosmos.gain * lerp(c.glow, c.glowAwake, z.awake) * f.reveal
          d.light.level = lerp(z.level, 1, 0.35) * f.reveal * 0.96
          d.light.on = z.awake
          const e = exits[i - 1]
          sync(e.material)
          e.light.on += ((hover === 'lobby' && spot === i ? 1 : 0) - e.light.on) * ease(config.motion.wake)
          e.light.level = show * 0.96
          e.material.uniforms.uGain.value = config.cosmos.gain * lerp(c.glow * 2, c.glowAwake * 1.3, e.light.on) * show
        })
      },
    })
    return () => void places.delete('inside')
  }, [zones, doors, exits])

  const navigate = useNavigate()
  const { point } = useStage.getState()
  type Hit = { stopPropagation: () => void }
  /** A place to click: a doorway seen from the lobby, the door back to it, or a board in the news room. */
  const hit = (from: number, what: string, go: () => void) => {
    const here = () => {
      const s = useStage.getState()
      return s.place === 'inside' && s.settled && s.view.spot === from
    }
    return {
      onPointerOver: (e: Hit) => { e.stopPropagation(); if (here()) point(what) },
      onPointerOut: () => point(null),
      onClick: (e: Hit) => { e.stopPropagation(); if (here()) go() },
    }
  }

  return (
    <group ref={group}>
      {zones.map((z, i) => {
        const room = i ? ROOMS[i - 1] : null
        const { panes, fill, lines } = z.built
        return (
          <group key={VIEWS[i]} ref={(g) => { groups.current[i] = g }} position={room?.at} rotation-y={room?.turn ?? 0}>
            {panes.glass && <mesh geometry={panes.glass} material={z.glass} frustumCulled={false} renderOrder={-5} raycast={() => null} />}
            <mesh geometry={fill} material={z.surface} frustumCulled={false} raycast={() => null} />
            {panes.ember && <mesh geometry={panes.ember} material={z.ember} frustumCulled={false} raycast={() => null} />}
            <mesh geometry={lines} material={z.lines} frustumCulled={false} renderOrder={10} raycast={() => null} />
            {z.cones.map((k, j) => <mesh key={j} geometry={k.shape} material={k.material} position={k.at} renderOrder={5} raycast={() => null} />)}
            <Signs signs={z.signs} light={z.light} />
            {i === 0 && doors.map((d, j) => {
              const { door, glow, turn } = ROOMS[j]
              return (
                <group key={j}>
                  <mesh geometry={d.shape} material={d.material} position={[glow.at[0], glow.at[1], glow.at[2]]} rotation-y={turn} renderOrder={5} raycast={() => null} />
                  <Signs signs={signsOf(j)} light={d.light} />
                  <mesh visible={false} position={door.at} rotation-y={turn} {...hit(0, SPOTS[j].id, () => void navigate(SPOTS[j].path))}><planeGeometry args={door.size} /></mesh>
                </group>
              )
            })}
            {i === 2 && BOARDS.map(({ x, turn, text }, side) => (
              <mesh key={text} visible={false} position={[x, BOARD.y + BOARD.h / 2, BOARD.z + 0.05]} rotation-y={turn} {...hit(2, side ? 'leaks' : 'official', () => { void navigate(side ? '/news/leaks' : '/news/official'); scrollToPage() })}><planeGeometry args={[BOARD.w, BOARD.h]} /></mesh>
            ))}
            {room && (
              <>
                <mesh geometry={exits[i - 1].shape} material={exits[i - 1].material} position={[room.exit.at[0], 0.012, room.exit.at[2]]} rotation-y={room.exit.turn} renderOrder={5} raycast={() => null} />
                <Signs signs={exits[i - 1].sign} light={exits[i - 1].light} />
                <group position={room.exit.at} rotation-y={room.exit.turn}>
                  <mesh visible={false} position={[0, 1.6, 0.2]} {...hit(i, 'lobby', () => { takeDoor(); void navigate('/') })}><planeGeometry args={[2.3, 3.2]} /></mesh>
                </group>
              </>
            )}
            {i === 3 && <Terminals slots={TERMINALS} level={z.art} />}
            {i === 3 && <Pictures slots={SCREENS} pick="newest" level={z.art} />}
            {i === 4 && <Pictures slots={QUARTERS} pick="mine" level={z.art} />}
          </group>
        )
      })}
    </group>
  )
}
