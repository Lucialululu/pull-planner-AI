import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useStage } from '../../state/stage'
import { still } from '../../state/input'
import { makeCosmosMaterial, syncCosmosMaterial } from '../cosmos/cosmosMaterial'
import { blackFill, makeLineMaterial, syncLineMaterial } from '../lines/lineMaterial'
import { places } from '../place'
import { config } from '../scene.config'
import { BAY } from '../rooms/bay'
import { buildObservatory, PIVOT } from './buildObservatory'

export function Observatory() {
  const group = useRef<THREE.Group>(null!)
  const { built, lines, glass, ember, floor } = useMemo(() => {
    const built = buildObservatory()
    if (import.meta.env.DEV) console.info(`observatory: ${built.segments} line segments`)
    return {
      built,
      lines: makeLineMaterial(),
      glass: makeCosmosMaterial('glass'),
      ember: makeCosmosMaterial('glow', [0.55, 1, -1]),
      floor: makeCosmosMaterial('glow', [0.13, 5.6, 1]),
    }
  }, [])

  useLayoutEffect(() => {
    lines.uniforms.uRevealY.value.set(-0.6, 5.6)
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
        for (const m of [glass, ember, floor]) {
          syncCosmosMaterial(m, f.dpr)
          m.uniforms.uTime.value = t * config.cosmos.drift * 3
        }
        glass.uniforms.uGain.value = config.cosmos.gain * THREE.MathUtils.lerp(c.glass, c.glassAwake, f.awake)
        ember.uniforms.uGain.value = THREE.MathUtils.lerp(c.ember, c.emberAwake, f.awake) * f.reveal
        floor.uniforms.uGain.value = config.cosmos.gain * THREE.MathUtils.lerp(c.floor, c.floorAwake, f.awake)
      },
    })
    return () => void places.delete('observatory')
  }, [lines, glass, ember, floor])

  const { point } = useStage.getState()
  const here = () => useStage.getState().place === 'observatory'
  return (
    <group ref={group}>
      <mesh geometry={built.panes.glass} material={glass} renderOrder={-5} />
      <mesh geometry={built.fill} material={blackFill} frustumCulled={false} />
      <mesh geometry={built.panes.ember} material={ember} />
      {/* light from the window, on the floor and on the stage above it */}
      <mesh geometry={floorShape} material={floor} position-y={0.002} renderOrder={5} dispose={null} />
      <mesh geometry={stageShape} material={floor} position={[PIVOT.x, 0.124, PIVOT.z]} renderOrder={5} dispose={null} />
      <mesh geometry={built.lines} material={lines} frustumCulled={false} renderOrder={10} raycast={() => null} />
      <mesh
        visible={false}
        position={[0, 2.6, -0.5]}
        onPointerOver={() => here() && point(true)}
        onPointerOut={() => here() && point(false)}
      >
        <boxGeometry args={[BAY.half * 2, 5.2, 5.5]} />
      </mesh>
    </group>
  )
}

// flat shapes in the xz plane, so their own coordinates can drive the fade
const floorShape = new THREE.PlaneGeometry(BAY.half * 2, BAY.front + 2.7).rotateX(-Math.PI / 2).translate(0, 0, (BAY.front - 2.7) / 2)
const stageShape = new THREE.CircleGeometry(2.04, 80).rotateX(-Math.PI / 2)
