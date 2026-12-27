import { useLayoutEffect, useMemo, useRef } from 'react'
import { useThree } from '@react-three/fiber'
import { useNavigate } from 'react-router'
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { still } from '../state/input'
import { NAV, SPOTS, type SpotId } from '../state/spots'
import { flight, jump, useStage } from '../state/stage'
import { makeCosmosMaterial, syncCosmosMaterial } from './cosmos/cosmosMaterial'
import { syncLineMaterial } from './lines/lineMaterial'
import { places } from './place'
import { cockpit, HATCH } from './room/cockpit'
import { dome } from './room/dome'
import { makeFinish } from './room/finish'
import { makeFloor } from './room/floor'
import { Kit } from './room/kit'
import { makeRoom, type Room } from './room/makeRoom'
import { giant, makePlanets, PLANETS } from './room/planets'
import { copyPose, makePose, makeTrack } from './room/track'
import { between, DOME, setPose, trackTo } from './room/views'
import { config } from './scene.config'

const { lerp } = THREE.MathUtils

/** Where the name of each place stands, in window pixels. `moved` is called with every picture. */
export const names = { at: Object.fromEntries(SPOTS.map((s) => [s.id, { x: 0, y: 0 }])) as Record<SpotId, { x: number; y: number }>, moved: () => {} }
/** What the names are tied to. */
const ANCHORS: Record<SpotId, THREE.Vector3> = {
  upcoming: new THREE.Vector3(0, HATCH.y, HATCH.z),
  news: new THREE.Vector3(...PLANETS.news.at).setY(1.15),
  leaks: new THREE.Vector3(...PLANETS.leaks.at).setY(1.15),
  archive: new THREE.Vector3(-2.1, 2.13, -1.17),
  quarters: new THREE.Vector3(1.96, 2.1, -1.27),
}

function build(gl: THREE.WebGLRenderer) {
  const t0 = performance.now()
  const generator = new THREE.PMREMGenerator(gl), env = generator.fromScene(new RoomEnvironment(), 0.06).texture
  generator.dispose()
  const make = (draw: (k: Kit) => void) => { const k = new Kit(); draw(k); return makeRoom(k, env) }
  const cabin = make(cockpit), top = make(dome)
  const cabinFloor = makeFloor(3.6, env, config.room.env), topFloor = makeFloor(7.5, env, config.room.env)
  cabin.group.add(cabinFloor.mesh)
  top.group.add(topFloor.mesh)
  top.group.position.copy(DOME)
  const planets = makePlanets(), far = giant([36, 20.5, -80], 13.5)
  cabin.group.add(planets.group)
  top.group.add(far.group)
  const sky = new THREE.Mesh(new THREE.SphereGeometry(150, 48, 32), makeCosmosMaterial('glass'))
  sky.material.depthWrite = false
  sky.renderOrder = -5
  sky.raycast = () => {}
  if (import.meta.env.DEV) console.info(`rooms: ${cabin.segments} + ${top.segments} line segments, built in ${Math.round(performance.now() - t0)} ms`)
  return { cabin, top, cabinFloor, topFloor, planets, far, sky, env, finish: makeFinish() }
}

/** The control room, the planets outside its window, and the telescope room above it. */
export function Deck() {
  const group = useRef<THREE.Group>(null!)
  const gl = useThree((s) => s.gl)
  const world = useMemo(() => build(gl), [gl])
  useLayoutEffect(() => () => { world.finish.dispose(); world.env.dispose() }, [world])

  useLayoutEffect(() => {
    const { cabin, top, cabinFloor, topFloor, planets, far, sky, finish } = world
    // the lamps never move, so their shadows are drawn once for each room
    gl.shadowMap.enabled = true
    gl.shadowMap.type = THREE.PCFShadowMap
    gl.shadowMap.autoUpdate = false
    const shadowed = new Set<Room>()
    const only = (room: Room) => {
      cabin.group.visible = room === cabin
      top.group.visible = room === top
      if (!shadowed.has(room)) { shadowed.add(room); gl.shadowMap.needsUpdate = true }
    }

    const goal = makePose(), now = makePose(), from = makePose()
    let track: ReturnType<typeof makeTrack> | null = null
    let shape = '' // the size of the window the track was made for
    let mix = 0, show = 1, count = 0
    const awake: Record<SpotId, number> = { upcoming: 0, news: 0, leaks: 0, archive: 0, quarters: 0 }
    const back = new THREE.Vector3(), small = new THREE.Quaternion(), turn = new THREE.Euler(0, 0, 0, 'YXZ'), at = new THREE.Vector3()

    places.set('inside', {
      group: group.current,
      prepare(camera, f) {
        const w = f.size.x / f.dpr, h = f.size.y / f.dpr, { spot } = f.view, c = config.room
        setPose(goal, spot, w, h)
        if (flight.start) {
          flight.start = false
          copyPose(now, from)
          track = null
        }
        if (flight.t < 1) {
          if (!track || shape !== `${w} ${h}`) { track = trackTo(from, goal); shape = `${w} ${h}` }
          track(flight.t, now)
        } else copyPose(goal, now)

        // out of the jump, and backwards into it: the view is as wide as the one of the lines, then closes in and turns upright
        const arriving = jump.mode === 'arrive' || jump.mode === 'dissolve'
        const wide = arriving ? 1 - THREE.MathUtils.smootherstep(Math.pow(jump.open, 0.62), 0, 1) : 0
        const drift = now.drift * (arriving ? jump.open : 1)
        camera.quaternion.setFromEuler(turn.set(now.pitch, now.yaw, 0))
        camera.position.copy(now.p).add(back.set(f.mx * drift, f.my * drift * 0.5, 0).applyQuaternion(camera.quaternion))
        camera.quaternion.multiply(small.setFromEuler(turn.set(f.my * 0.012, -f.mx * 0.02, 0)))
        if (wide) camera.quaternion.multiply(small.setFromEuler(turn.set(0, 0, wide * config.jump.roll)))
        camera.near = 0.08
        camera.far = 220
        // the picture is composed for the part of the window between the navigation and the text
        const high = now.end - NAV
        camera.fov = lerp(now.fov, 122, wide)
        camera.aspect = w / high
        camera.setViewOffset(w, high, 0, -NAV - (now.up * high) / 2, w, h)
        camera.updateProjectionMatrix()
        camera.updateMatrixWorld()

        const time = still.matches ? 0 : f.time, { hover } = useStage.getState()
        const ease = still.matches ? 1 : 1 - Math.exp(-config.motion.wake * f.dt)
        for (const { id } of SPOTS) awake[id] += ((hover === id && !spot ? 1 : 0) - awake[id]) * ease
        mix = between(now.p)
        show = f.reveal
        cabin.wake(awake)
        planets.update(time, awake, now.p)
        far.move(time)
        // at home every screen moves, elsewhere only what is in the picture
        if (!still.matches && mix < 0.5) cabin.play(time, (s) => (flight.t < 1 || !spot ? true : s === spot))
        for (const room of [cabin, top]) { syncLineMaterial(room.lines, c.lineNear, c.lineFar, c.lift, f); room.lines.uniforms.uReveal.value = 1000; room.lines.uniforms.uGain.value = c.lineGain }
        sky.position.copy(camera.position)
        syncCosmosMaterial(sky.material, f.dpr)
        const u = sky.material.uniforms
        u.uTime.value = c.skyStart + time * config.cosmos.drift
        u.uStars.value = c.stars
        u.uGrain.value = c.skyGrain
        u.uGain.value = lerp(c.sky, c.skyDome, mix)

        for (const { id } of SPOTS) {
          at.copy(ANCHORS[id]).project(camera)
          names.at[id].x = ((at.x + 1) / 2) * w
          names.at[id].y = ((1 - at.y) / 2) * h
        }
        names.moved()
      },
      draw(gl, scene, camera, to) {
        const { size } = finish
        gl.getDrawingBufferSize(size)
        finish.fit(size, mix > 0 && mix < 1)
        count++
        for (const [room, floor, target, seen] of [[cabin, cabinFloor, finish.a, mix < 1 && camera.position.z > -5], [top, topFloor, mix < 1 ? finish.b : finish.a, mix > 0]] as const) {
          // out in space the control room is behind us, but its planets are not
          if (!(room === cabin ? mix < 1 : seen)) continue
          only(room)
          // the blurred reflection may lag a picture behind
          if (seen && (count % 2 || !shadowed.has(room))) floor.mirror(gl, scene, camera)
          gl.setRenderTarget(target)
          gl.render(scene, camera)
        }
        finish.draw(gl, to, mix < 1 ? mix : 0, show)
      },
      async warm(gl, scene, camera) {
        gl.setRenderTarget(finish.a)
        const done = [cabin, top].map((room) => { only(room); shadowed.clear(); return gl.compileAsync(room.group, camera, scene) })
        gl.setRenderTarget(null)
        await Promise.all(done)
      },
    })
    return () => void places.delete('inside')
  }, [world, gl])

  const navigate = useNavigate()
  const { point } = useStage.getState()
  type Hit = { stopPropagation: () => void }
  /** The places to click, seen from the seat. */
  const hit = (spot: SpotId) => {
    const here = () => { const s = useStage.getState(); return s.place === 'inside' && s.settled && !s.view.spot }
    return {
      visible: false,
      onPointerOver: (e: Hit) => { if (here()) { e.stopPropagation(); point(spot) } },
      onPointerOut: () => point(null),
      onClick: (e: Hit) => { if (here()) { e.stopPropagation(); void navigate(SPOTS.find((s) => s.id === spot)!.path) } },
    }
  }
  return (
    <group ref={group}>
      <primitive object={world.sky} />
      <primitive object={world.cabin.group} />
      <primitive object={world.top.group} />
      {/* what the mouse can hit: simple shapes, never drawn. The gaps between the screens belong to them. */}
      {world.cabin.slots.map((s, i) => s.spot && (
        <mesh key={i} {...hit(s.spot)} matrixAutoUpdate={false} matrix={s.m}><planeGeometry args={[s.w + 0.24, s.h + 0.24]} /></mesh>
      ))}
      <mesh {...hit('upcoming')} position={[0, HATCH.y - 0.15, HATCH.z]} rotation-x={Math.PI / 2}><circleGeometry args={[HATCH.r + 0.3, 24]} /></mesh>
      {(['news', 'leaks'] as const).map((id) => <mesh key={id} {...hit(id)} position={PLANETS[id].at}><sphereGeometry args={[PLANETS[id].r * 1.35, 24, 16]} /></mesh>)}
    </group>
  )
}
