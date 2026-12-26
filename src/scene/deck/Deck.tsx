import { useLayoutEffect, useMemo, useRef } from 'react'
import { useThree } from '@react-three/fiber'
import { useNavigate } from 'react-router'
import * as THREE from 'three'
import { scrollToPage, still } from '../../state/input'
import { heroEnd, NAV, SPOTS } from '../../state/spots'
import { flight, jump, useStage } from '../../state/stage'
import { makeCosmosMaterial, syncCosmosMaterial } from '../cosmos/cosmosMaterial'
import { makeLineMaterial, syncLineMaterial } from '../lines/lineMaterial'
import type { Built } from '../lines/Sketch'
import { makeSurfaceMaterial, setLamps, syncSurface, throwShadows, type Beam, type Lamp } from '../lines/surfaceMaterial'
import { places } from '../place'
import { config } from '../scene.config'
import { makeLowPicture, LOW_MASK } from '../retro/lowPicture'
import { makeRetroMaterial } from '../retro/retroMaterial'
import { buildLobby, lobbyMovers } from './buildLobby'
import { BOARD, BOARDS, buildNews } from './buildNews'
import { buildUpcoming } from './buildObservatory'
import { buildOffice, SCREENS, TERMINALS } from './buildOffice'
import { buildQuarters, QUARTERS } from './buildQuarters'
import { doorMark, type Flat } from './parts'
import { Pictures } from './Pictures'
import { LOBBY, placed, roomAt, ROOMS, THICK, type Cone, type Sign } from './rooms'
import { coneShape, Signs } from './Signs'
import { Terminals } from './Terminals'
import { copyPose, makePose, makeTrack, type Pose } from './track'

const { lerp, degToRad, radToDeg } = THREE.MathUtils
const VIEWS = ['home', ...SPOTS.map((s) => s.id)] as const
const PLACED = [new THREE.Matrix4(), ...ROOMS.map(placed)]
/** Letters on the two news boards. */
const TITLES: Sign[] = BOARDS.map(({ x, turn, text }) => {
  const left = -BOARD.w / 2 + 0.4
  return { text, turn, size: 0.34, side: 'left', at: [x + left * Math.cos(turn) + 0.012 * Math.sin(turn), BOARD.y + BOARD.h - 0.5, BOARD.z - left * Math.sin(turn) + 0.012 * Math.cos(turn)] }
})

const target = new THREE.Vector3()
/** The camera for a view, in a window of w by h CSS pixels. */
function setPose(pose: Pose, spot: number, w: number, h: number) {
  const c = config[VIEWS[spot]]
  pose.p.set(c.x, c.y, c.z).applyMatrix4(PLACED[spot])
  target.set(c.targetX, c.targetY, c.targetZ).applyMatrix4(PLACED[spot]).sub(pose.p)
  pose.yaw = Math.atan2(-target.x, -target.z)
  pose.pitch = Math.atan2(target.y, Math.hypot(target.x, target.z))
  pose.end = heroEnd(w, h)
  // a picture narrower than the one it was composed for sees a wider angle, up to a point
  const wide = Math.max(1, c.aspect / (w / (pose.end - NAV)))
  pose.fov = Math.min(74, radToDeg(2 * Math.atan(Math.tan(degToRad(c.fov / 2)) * wide)))
  Object.assign(pose, { near: c.near, far: c.far, drift: c.drift })
}
/** The camera on its way through a doorway, looking into the room. */
function doorPose(room: number, inside: boolean, like: Pose): Pose {
  const r = ROOMS[room - 1]
  return { ...like, p: new THREE.Vector3(...(inside ? r.in : r.out)), yaw: r.gate.turn, pitch: 0, fov: Math.min(74, like.fov + 6), drift: 0.2 }
}
/**
 * The way from where the camera is to a view. A room is left the way it was entered: backwards out of its
 * doorway, so the lobby opens up around it; into the next room it goes on from there.
 */
function trackTo(from: Pose, goal: Pose, spot: number) {
  const start = roomAt(from.p)
  if (start === spot) return makeTrack([from, goal])
  const keys = [from]
  if (start) keys.push(doorPose(start, true, from), doorPose(start, false, from))
  if (start && spot) {
    const a = keys[keys.length - 1], b = doorPose(spot, false, goal)
    // a few steps back into the lobby, to see both doorways
    keys.push({ ...a, p: a.p.clone().lerp(b.p, 0.5).add(new THREE.Vector3(0, 0, 3.6)), yaw: (a.yaw + b.yaw) / 2 })
  }
  if (spot) keys.push(doorPose(spot, false, goal), doorPose(spot, true, goal))
  return makeTrack([...keys, goal])
}

/** Everything one room is made of. The lobby is the first. */
function makeZone(built: Built, lamps: Lamp[], beam: Beam, cones: Cone[], signs: Sign[], retro = false) {
  const lines = makeLineMaterial(), surface = retro ? makeRetroMaterial() : makeSurfaceMaterial()
  lines.uniforms.uRevealY.value.set(-0.6, 18)
  setLamps(surface, lamps)
  return {
    built, lines, surface, beam, signs, retro,
    /** where its things are drawn: in the small picture or in the sharp one */
    layer: retro ? LOW_MASK : 1,
    glass: makeCosmosMaterial('glass'),
    ember: makeCosmosMaterial('glow', [0.55, 1, -1]),
    cones: cones.map((c) => ({ at: c.at, shape: coneShape(c), up: !!c.up, material: makeCosmosMaterial('glow', [0.7, c.reach, 3]) })),
    awake: 0,
    level: 1,
    art: { value: 1 },
    light: { level: 1, on: 0, shown: 1 },
  }
}

/** Lines that draw themselves into a doorway while the mouse is over it. */
function makeMark(shape: Flat, step: number, roll?: number, lift = config.deck.lift) {
  const { lines, high } = doorMark(shape, step, roll)
  const material = makeLineMaterial()
  material.uniforms.uRevealY.value.set(0, high)
  return { lines, material, lift }
}
function Mark({ lines, material }: ReturnType<typeof makeMark>) {
  return <mesh geometry={lines} material={material} frustumCulled={false} renderOrder={11} raycast={() => null} />
}

function useDeck() {
  return useMemo(() => {
    const t0 = performance.now()
    const builders = [buildUpcoming, buildNews, buildOffice, buildQuarters]
    const zones = [makeZone(buildLobby(), LOBBY.lamps, LOBBY.beam, LOBBY.cones, [], true), ...ROOMS.map((r, i) => makeZone(builders[i](), r.lamps, r.beam, r.cones, i === 1 ? TITLES : []))]
    const doors = ROOMS.map(({ glow, gate }) => ({
      mark: makeMark(gate.low, 0.32, gate.roll, 0.3),
      material: makeCosmosMaterial('glow', [0.13, glow.reach, 1]),
      shape: new THREE.PlaneGeometry(glow.reach * 2, glow.reach * 2).rotateX(-Math.PI / 2).translate(0, 0, -glow.reach * 0.55),
      light: { level: 1, on: 0, shown: 1, lift: 0.3 },
    }))
    if (import.meta.env.DEV) console.info(`rooms: ${zones.map((z) => z.built.segments).join(' + ')} line segments, built in ${Math.round(performance.now() - t0)} ms`)
    // the same doorways from inside
    const exits = ROOMS.map(({ gate }) => ({
      mark: makeMark(gate.shape, 0.09, gate.roll && THICK - gate.roll),
      material: makeCosmosMaterial('glow', [0.13, 2.4, 1]),
      shape: new THREE.PlaneGeometry(4.8, 4.8).rotateX(-Math.PI / 2).translate(0, 0, -2.4 * 0.55),
      on: 0,
    }))
    return { zones, doors, exits, movers: lobbyMovers(), chunky: makeLowPicture() }
  }, [])
}
/** Which room a sign of the lobby belongs to. */
const signsOf = (i: number) => LOBBY.signs.filter((s) => (i === 3 ? s.text === 'My' || s.text === 'characters' : s.text === SPOTS[i].name))

/** The lobby and the four rooms behind its doorways. */
export function Deck() {
  const group = useRef<THREE.Group>(null!)
  const { zones, doors, exits, movers, chunky } = useDeck()
  const moving = useRef<(THREE.Group | null)[]>([])
  const gl = useThree((s) => s.gl)

  // nothing in the rooms moves, so their shadows are drawn once
  useLayoutEffect(() => {
    const targets = zones.map((z) => throwShadows(gl, z.surface, z.beam, [z.built.fill]))
    return () => targets.forEach((t) => t.dispose())
  }, [gl, zones])

  useLayoutEffect(() => {
    const goal = makePose(), now = makePose()
    let track: ReturnType<typeof makeTrack> | null = null
    let shape = '' // the size of the window the track was made for
    const back = new THREE.Vector3(), small = new THREE.Quaternion(), turn = new THREE.Euler(0, 0, 0, 'YXZ')
    const from = makePose()

    places.set('inside', {
      group: group.current,
      first: chunky.draw,
      prepare(camera, f) {
        const c = config.deck
        const w = f.size.x / f.dpr, h = f.size.y / f.dpr
        const spot = f.view.spot
        setPose(goal, spot, w, h)
        if (flight.start) {
          flight.start = false
          copyPose(now, from)
          track = null
        }
        if (flight.t < 1) {
          if (!track || shape !== `${w} ${h}`) { track = trackTo(from, goal, spot); shape = `${w} ${h}` }
          track(flight.t, now)
        } else copyPose(goal, now)

        // out of the jump: the view of the lobby is as wide as the one of the lines, then closes in and turns upright
        const arriving = jump.mode === 'arrive'
        const wide = arriving ? 1 - THREE.MathUtils.smootherstep(Math.pow(jump.open, 0.62), 0, 1) : 0
        const drift = now.drift * (arriving ? jump.open : 1)
        camera.quaternion.setFromEuler(turn.set(now.pitch, now.yaw, 0))
        camera.position.copy(now.p).add(back.set(f.mx * drift, f.my * drift * 0.5, 0).applyQuaternion(camera.quaternion))
        camera.quaternion.multiply(small.setFromEuler(turn.set(-f.my * drift * 0.02, f.mx * drift * 0.05, 0)))
        if (wide) camera.quaternion.multiply(small.setFromEuler(turn.set(0, 0, wide * config.jump.roll)))
        camera.far = 90
        // the picture is composed for the part of the window between the navigation and the text
        camera.fov = lerp(now.fov, 122, wide)
        camera.aspect = w / (now.end - NAV)
        camera.setViewOffset(w, now.end - NAV, 0, -NAV, w, h)

        const { hover } = useStage.getState()
        const where = roomAt(now.p)
        const time = still.matches ? 0 : f.time
        const ease = (speed: number) => (still.matches ? 1 : 1 - Math.exp(-speed * f.dt))
        chunky.fit(f.size, f.dpr)
        movers.forEach((m, i) => { const o = moving.current[i]; if (o) m.move(time, o) })
        const sync = (m: THREE.ShaderMaterial, retro = false) => {
          syncCosmosMaterial(m, retro ? 1 : f.dpr)
          if (retro) { m.uniforms.uSnap.value.copy(chunky.low).multiplyScalar(0.5); m.uniforms.uGrain.value = 0.25 }
          m.uniforms.uTime.value = time * config.cosmos.drift * 3
        }
        const mark = ({ material, lift }: ReturnType<typeof makeMark>, on: number) => {
          material.visible = on > 0.01
          syncLineMaterial(material, near, far, lift, f)
          material.uniforms.uReveal.value = on
          material.uniforms.uGain.value = c.mark
        }
        const { near, far } = now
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
          if (z.retro) {
            const u = z.surface.uniforms
            u.uSnap.value.copy(chunky.low).multiplyScalar(0.5)
            u.uAmbient.value = config.retro.ambient
            u.uHaze.value.setStyle(config.retro.haze, THREE.LinearSRGBColorSpace)
          }
          for (const m of [z.glass, z.ember]) sync(m, z.retro)
          z.art.value = show
          z.light.level = show * 0.96
          // from the lobby one would see only a piece of the letters on the news boards
          z.light.shown += ((where === i ? 1 : 0) - z.light.shown) * ease(c.settle)
          z.glass.uniforms.uGain.value = config.cosmos.gain * lerp(c.glass, c.glassAwake, z.awake) * show
          z.ember.uniforms.uGain.value = lerp(c.ember, c.emberAwake, z.awake) * show
          for (const k of z.cones) { sync(k.material, z.retro); k.material.uniforms.uGain.value = c.cone * (z.retro ? 2.2 : 1) * show }
          if (!i) return
          const d = doors[i - 1]
          sync(d.material, true)
          d.material.uniforms.uGain.value = config.cosmos.gain * lerp(c.glow, c.glowAwake, z.awake) * f.reveal
          // the names over the doorways are for the lobby
          d.light.shown += ((where ? 0 : 1) - d.light.shown) * ease(c.settle)
          d.light.level = lerp(z.level, 1, 0.35) * f.reveal * 0.96
          d.light.on = z.awake
          mark(d.mark, z.awake)
          const e = exits[i - 1]
          sync(e.material)
          e.on += ((hover === 'lobby' && spot === i ? 1 : 0) - e.on) * ease(config.motion.wake)
          mark(e.mark, e.on)
          e.material.uniforms.uGain.value = config.cosmos.gain * lerp(c.glow * 2, c.glowAwake * 1.3, e.on) * show
        })
      },
    })
    return () => void places.delete('inside')
  }, [zones, doors, exits, movers, chunky])
  useLayoutEffect(() => chunky.dispose, [chunky])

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
      onPointerOver: (e: Hit) => { if (here()) { e.stopPropagation(); point(what) } },
      onPointerOut: () => point(null),
      onClick: (e: Hit) => { if (here()) { e.stopPropagation(); go() } },
    }
  }

  return (
    <group ref={group}>
      <primitive object={chunky.quad} />
      {movers.map(({ built: { fill, panes } }, i) => (
        <group key={i} ref={(o) => { moving.current[i] = o }}>
          {!!fill.getAttribute('position').count && <mesh layers-mask={LOW_MASK} geometry={fill} material={zones[0].surface} frustumCulled={false} raycast={() => null} />}
          {panes.ember && <mesh layers-mask={LOW_MASK} geometry={panes.ember} material={zones[0].ember} frustumCulled={false} raycast={() => null} />}
        </group>
      ))}
      {zones.map((z, i) => {
        const room = i ? ROOMS[i - 1] : null
        const { panes, fill, lines } = z.built
        return (
          <group key={VIEWS[i]} position={room?.at} rotation-y={room?.turn ?? 0}>
            {panes.glass && <mesh layers-mask={z.layer} geometry={panes.glass} material={z.glass} frustumCulled={false} renderOrder={-5} raycast={() => null} />}
            <mesh layers-mask={z.layer} geometry={fill} material={z.surface} frustumCulled={false} raycast={() => null} />
            {panes.ember && <mesh layers-mask={z.layer} geometry={panes.ember} material={z.ember} frustumCulled={false} raycast={() => null} />}
            {!z.retro && <mesh geometry={lines} material={z.lines} frustumCulled={false} renderOrder={10} raycast={() => null} />}
            {z.cones.map((k, j) => <mesh key={j} layers-mask={z.layer} geometry={k.shape} material={k.material} position={k.at} rotation-x={k.up ? Math.PI : 0} renderOrder={5} raycast={() => null} />)}
            <Signs signs={z.signs} light={z.light} />
            {i === 0 && doors.map((d, j) => {
              const { door, glow, gate: { turn } } = ROOMS[j]
              return (
                <group key={j}>
                  <mesh layers-mask={LOW_MASK} geometry={d.shape} material={d.material} position={[glow.at[0], glow.at[1], glow.at[2]]} rotation-y={turn} renderOrder={5} raycast={() => null} />
                  <Signs signs={signsOf(j)} light={d.light} />
                  <group position={ROOMS[j].gate.at} rotation-y={turn}><Mark {...d.mark} /></group>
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
                <group position={room.exit.at} rotation-y={room.exit.turn}>
                  <Mark {...exits[i - 1].mark} />
                  <mesh visible={false} position={[0, room.exit.size[1] / 2, 0.25]} {...hit(i, 'lobby', () => void navigate('/'))}><planeGeometry args={room.exit.size} /></mesh>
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
