import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useStage } from '../../state/stage'
import { still } from '../../state/input'
import { makeCosmosMaterial, syncCosmosMaterial } from '../cosmos/cosmosMaterial'
import { blackFill, makeLineMaterial, syncLineMaterial } from '../lines/lineMaterial'
import { places } from '../place'
import { config } from '../scene.config'
import { buildObservatory, FLOOR_RADIUS } from './buildObservatory'

export function Observatory() {
  const group = useRef<THREE.Group>(null!)
  const { built, lines, glass, floor } = useMemo(() => {
    const built = buildObservatory()
    if (import.meta.env.DEV) console.info(`observatory: ${built.segments} line segments`)
    return {
      built,
      lines: makeLineMaterial(),
      glass: makeCosmosMaterial('glass'),
      floor: makeCosmosMaterial('glow', [0.13, FLOOR_RADIUS * 1.15, 1]),
    }
  }, [])

  useLayoutEffect(() => {
    lines.uniforms.uRevealY.value.set(-1, 6.2)
    places.set('observatory', {
      group: group.current,
      prepare(camera, f) {
        const c = config.observatory
        camera.fov = c.fov
        const aspect = f.size.x / f.size.y
        const back = Math.max(1, 1.6 / aspect)
        // in a tall window the text sits below, so the room moves to the middle
        const side = THREE.MathUtils.clamp((aspect - 0.9) / 0.5, 0, 1)
        camera.position.set(c.cameraX * side + f.mx * config.motion.driftX, c.cameraY + f.my * config.motion.driftY, c.cameraZ * back)
        camera.lookAt(c.targetX * side + f.mx * 0.12, c.targetY - (1 - side) * 1.2, c.targetZ)
        const t = still.matches ? 0 : f.time
        syncLineMaterial(lines, c.near * back, c.far * back, c.lift, f)
        lines.uniforms.uReveal.value = f.reveal
        lines.uniforms.uGain.value = 1 + c.boost * f.awake
        for (const m of [glass, floor]) {
          syncCosmosMaterial(m, f.dpr)
          m.uniforms.uTime.value = t * config.cosmos.drift * 3
        }
        glass.uniforms.uGain.value = config.cosmos.gain * THREE.MathUtils.lerp(c.glass, c.glassAwake, f.awake)
        floor.uniforms.uGain.value = config.cosmos.gain * THREE.MathUtils.lerp(c.floor, c.floorAwake, f.awake)
      },
    })
    return () => void places.delete('observatory')
  }, [lines, glass, floor])

  const { point } = useStage.getState()
  const here = () => useStage.getState().place === 'observatory'
  return (
    <group ref={group}>
      <mesh geometry={built.panes.glass} material={glass} renderOrder={-5} />
      <mesh geometry={built.fill} material={blackFill} frustumCulled={false} />
      {/* light from the window, on the floor and on the stage above it */}
      <mesh geometry={floorShape} material={floor} position-y={0.002} renderOrder={5} dispose={null} />
      <mesh geometry={stageShape} material={floor} position-y={0.262} renderOrder={5} dispose={null} />
      <mesh geometry={built.lines} material={lines} frustumCulled={false} renderOrder={10} raycast={() => null} />
      <mesh
        visible={false}
        position={[0, 2.4, -0.5]}
        onPointerOver={() => here() && point(true)}
        onPointerOut={() => here() && point(false)}
      >
        <sphereGeometry args={[4.4, 16, 12]} />
      </mesh>
    </group>
  )
}

// a flat disc in the xz plane, so its own coordinates can drive the fade
const floorShape = new THREE.CircleGeometry(FLOOR_RADIUS, 96).rotateX(-Math.PI / 2)
const stageShape = new THREE.CircleGeometry(2.2, 80).rotateX(-Math.PI / 2)
