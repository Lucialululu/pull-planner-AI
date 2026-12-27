import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { board, jump, study, useStage } from '../../state/stage'
import { still } from '../../state/input'
import { makeCosmosMaterial, syncCosmosMaterial } from '../cosmos/cosmosMaterial'
import { jumpFov } from '../jump/Tunnel'
import { makeLineMaterial, syncLineMaterial } from '../lines/lineMaterial'
import { makeSurfaceMaterial, setLamps, syncSurface } from '../lines/surfaceMaterial'
import { places } from '../place'
import { config } from '../scene.config'
import { buildShip, ENGINES, PORT } from './buildShip'

/** Where the leader line of the Board button meets the ship, in window pixels. */
export const port = { x: 0, y: 0, moved: () => {} }

/** The ship is modelled around its wings; this moves its middle to the turning point. */
const MIDDLE = -1.3
const PLUME = 1.9

export function Ship() {
  const group = useRef<THREE.Group>(null!)
  const body = useRef<THREE.Group>(null!)
  const { built, lines, skin, sky, windows, dome, ember, engines, plume, plumeShape } = useMemo(() => {
    const built = buildShip()
    if (import.meta.env.DEV) console.info(`ship: ${built.segments} line segments`)
    return {
      built,
      lines: makeLineMaterial(),
      skin: makeSurfaceMaterial(),
      sky: makeCosmosMaterial('sky', [0, config.ship.hazeSize, 0]),
      windows: makeCosmosMaterial('glow', [1.4, 1, -1]),
      dome: makeCosmosMaterial('glow', [0.5, 1, 0]),
      ember: makeCosmosMaterial('glow', [0.55, 1, -1]),
      engines: makeCosmosMaterial('glow', [1.6, 1, -1]),
      plume: makeCosmosMaterial('glow', [0.7, PLUME, 2]),
      plumeShape: new THREE.CylinderGeometry(0.25, 0.07, PLUME, 32, 20, true).translate(0, -PLUME / 2, 0),
    }
  }, [])

  useLayoutEffect(() => {
    lines.uniforms.uRevealY.value.set(-6, 6.5)
    // the engines light their own surroundings
    setLamps(skin, ENGINES.map(({ at }) => ({ at: [at[0] * 1.4, at[1] + 0.8, at[2] - 0.6], reach: 3.4, power: 0.3, color: '#ff6a2c' })))
    const at = new THREE.Vector3()
    const turn = new THREE.Quaternion()
    // seen from behind and a little above, nose away from us
    const away = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.16, Math.PI, 0, 'YXZ'))
    places.set('ship', {
      group: group.current,
      prepare(camera, f) {
        const c = config.ship
        camera.fov = c.fov
        // on narrow windows the camera steps back so the whole ship stays in view
        const aspect = f.size.x / f.size.y
        const back = Math.max(1, 1.3 / aspect)
        camera.position.set(c.cameraX + f.mx * config.motion.driftX, c.cameraY + f.my * config.motion.driftY, c.cameraZ * back)
        camera.lookAt(0, c.targetY, 0)

        const t = still.matches ? 0 : f.time
        const b = body.current
        if (study) b.rotation.set(THREE.MathUtils.degToRad(study[0]), THREE.MathUtils.degToRad(study[1]), 0)
        else {
          b.position.set(c.offsetX, c.offsetY + Math.sin(t * 0.42) * c.bob, 0)
          // tilted towards us, then turned about its own axis, then banking a little
          b.rotation.set(c.pitch - f.my * c.lean * 0.6, c.yaw + Math.sin(t * c.swingSpeed) * c.swing + f.mx * c.lean, c.roll + Math.sin(t * 0.31) * 0.03 - f.mx * c.lean * 0.6)
        }

        // out of the jump: the camera falls back from the ship, and the lens closes
        let far = 0
        if (jump.mode === 'emerge') {
          const e = 1 - Math.pow(1 - jump.emerge, 3), z = camera.position.z
          camera.fov = THREE.MathUtils.lerp(104, c.fov, e)
          camera.position.z = THREE.MathUtils.lerp(5.5, z, e)
          far = camera.position.z - z
          b.rotation.z += (1 - e) * 0.9
        }
        // the jump: the camera pulls back, the ship turns its nose away and shoots off
        const { charge, leave } = jump.mode ? jump : { charge: 0, leave: 0 }
        let gone = 0
        if (charge > 0) {
          camera.fov = jumpFov()
          camera.position.z += config.jump.pull * charge
          camera.position.lerp(at.set(0, 0, camera.position.z), leave)
          camera.lookAt(0, 0, 0)
          b.quaternion.slerp(turn.copy(away), THREE.MathUtils.smootherstep(charge * 0.35 + leave * 1.1, 0, 1))
          gone = Math.pow(leave, 3.2) * 330
          b.position.multiplyScalar(1 - leave)
          b.position.z -= gone
          camera.far = 420
        }
        const awake = Math.max(f.awake, charge)

        syncLineMaterial(lines, Math.max(1, c.near * back + gone + far), c.far * back + gone + far, c.lift, f)
        lines.uniforms.uReveal.value = f.reveal
        syncSurface(skin, Math.max(1, c.near * back + gone + far), 90, 1 - THREE.MathUtils.smoothstep(leave, 0.86, 1), f.dpr)
        lines.uniforms.uGain.value = (1 + c.boost * awake) * (1 - THREE.MathUtils.smoothstep(leave, 0.86, 1))
        for (const m of [sky, windows, dome, ember, engines, plume]) {
          syncCosmosMaterial(m, f.dpr)
          m.uniforms.uTime.value = t * config.cosmos.drift * 3
        }
        const show = f.reveal * f.reveal * (1 - THREE.MathUtils.smoothstep(leave, 0.8, 1))
        sky.uniforms.uAspect.value = aspect
        sky.uniforms.uFade.value.y = c.hazeSize * Math.min(1, aspect * 0.85)
        sky.uniforms.uHaze.value = study === null ? c.haze * f.reveal * f.reveal * (1 - leave) : 0
        // stars tremble while the ship charges, then give way to the ones that stretch
        const shake = config.jump.shake * charge * (1 - leave)
        sky.uniforms.uShake.value.set(Math.sin(f.time * 61) * shake, Math.cos(f.time * 53) * shake)
        sky.uniforms.uStars.value *= 1 - THREE.MathUtils.smoothstep(leave, 0, 0.45)
        sky.uniforms.uGain.value = config.cosmos.gain
        if (study !== null) sky.uniforms.uStars.value = 0
        windows.uniforms.uGain.value = THREE.MathUtils.lerp(c.windows, c.windowsAwake, awake) * show
        dome.uniforms.uGain.value = THREE.MathUtils.lerp(c.dome, c.domeAwake, awake) * show
        ember.uniforms.uGain.value = THREE.MathUtils.lerp(c.ember, c.emberAwake, awake) * show
        engines.uniforms.uGain.value = THREE.MathUtils.lerp(c.engines, c.enginesAwake, awake) * show
        plume.uniforms.uGain.value = THREE.MathUtils.lerp(c.engines * 0.25, c.enginesAwake * 0.6, awake) * show

        camera.updateProjectionMatrix()
        camera.updateMatrixWorld()
        b.updateWorldMatrix(true, false)
        at.copy(PORT).setZ(PORT.z + MIDDLE).applyMatrix4(b.matrixWorld).project(camera)
        port.x = ((at.x + 1) / 2) * (f.size.x / f.dpr)
        port.y = ((1 - at.y) / 2) * (f.size.y / f.dpr)
        port.moved()
      },
    })
    return () => void places.delete('ship')
  }, [lines, skin, sky, windows, dome, ember, engines, plume])

  const { point } = useStage.getState()
  const here = () => useStage.getState().place === 'ship' && !jump.mode
  return (
    <group ref={group}>
      <mesh material={sky} frustumCulled={false} renderOrder={-10}>
        <planeGeometry args={[2, 2]} />
      </mesh>
      <group ref={body}>
        <group position-z={MIDDLE}>
          <mesh geometry={built.fill} material={skin} frustumCulled={false} />
          <mesh geometry={built.panes.windows} material={windows} />
          <mesh geometry={built.panes.dome} material={dome} />
          <mesh geometry={built.panes.ember} material={ember} />
          <mesh geometry={built.panes.engines} material={engines} />
          {ENGINES.map(({ at, size }) => (
            <mesh key={at.join()} geometry={plumeShape} material={plume} position={at} scale={size} rotation-x={Math.PI / 2} renderOrder={5} />
          ))}
          <mesh geometry={built.lines} material={lines} frustumCulled={false} renderOrder={10} raycast={() => null} />
          {/* what the mouse can hit: simple shapes, never drawn */}
          <group
            onPointerOver={(e) => { if (here()) { e.stopPropagation(); point('ship') } }}
            onPointerOut={() => here() && point(null)}
            onClick={() => here() && board()}
          >
            <mesh visible={false} position={[0, 0.1, 1.6]}><boxGeometry args={[1.6, 1.2, 12.8]} /></mesh>
            <mesh visible={false} position={[0, 0.1, -0.9]}><boxGeometry args={[9.4, 1.3, 4.6]} /></mesh>
          </group>
        </group>
      </group>
    </group>
  )
}
