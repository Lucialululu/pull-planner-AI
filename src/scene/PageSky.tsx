import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { makeCosmosMaterial, syncCosmosMaterial } from './cosmos/cosmosMaterial'
import { places } from './place'
import { config } from './scene.config'

/** On pages the scene is only a faint cosmos behind the heading. It is drawn once and then rests. */
export function PageSky() {
  const group = useRef<THREE.Group>(null!)
  const sky = useMemo(() => makeCosmosMaterial('sky', [0, 1, 0]), [])
  useLayoutEffect(() => {
    places.set('page', {
      group: group.current,
      prepare(camera, f) {
        const c = config.page
        camera.fov = 30
        camera.position.set(0, 0, 20)
        camera.rotation.set(0, c.turn, 0)
        syncCosmosMaterial(sky, f.dpr)
        const u = sky.uniforms
        u.uAspect.value = f.size.x / f.size.y
        u.uCenter.value.set(c.x, c.y)
        // smaller in narrow windows, so it stays clear of the heading
        u.uFade.value.y = c.size * Math.min(1, u.uAspect.value * 0.9)
        u.uHaze.value = c.haze
        u.uGain.value = config.cosmos.gain * c.gain
        u.uStars.value *= 0.6
      },
    })
    return () => void places.delete('page')
  }, [sky])
  return <group ref={group}><mesh material={sky} frustumCulled={false}><planeGeometry args={[2, 2]} /></mesh></group>
}
