import { useEffect, useMemo, useRef } from 'react'
import { useThree } from '@react-three/fiber'
import * as THREE from 'three'
import type { Character } from '../../../shared/schema.ts'
import { artOf, byRelease, useRoster } from '../../roster/store'
import { wake } from '../../state/stage'
import { config } from '../scene.config'
import { artShape, makeArtMaterial } from './artMaterial'
import type { Slot } from './parts'

/** Splash art in the frames of a room. Frames without a picture keep their drawn emblem. */
export function Pictures({ slots, pick, level }: { slots: Slot[]; pick: 'newest' | 'mine'; level: { value: number } }) {
  const { characters, roster, settings } = useRoster()
  const shown = useMemo(() => {
    const list = characters.filter((c) => artOf(c, settings) && (pick === 'newest' || roster[c.id]?.owned)).sort(byRelease).slice(0, slots.length)
    // the newest of mine hangs in the middle
    return pick === 'mine' && list.length > 1 ? [list[1], list[0], ...list.slice(2)] : list
  }, [characters, roster, settings, pick, slots])
  return <>{slots.map((slot, i) => (shown[i] ? <Picture key={i} slot={slot} character={shown[i]} level={level} /> : null))}</>
}

const loader = new THREE.TextureLoader()

function Picture({ slot, character, level }: { slot: Slot; character: Character; level: { value: number } }) {
  const owned = useRoster((s) => !!s.roster[character.id]?.owned)
  const url = useRoster((s) => artOf(character, s.settings)?.card)
  const { shape, material } = useMemo(() => ({ shape: artShape(slot), material: makeArtMaterial(level) }), [slot, level])
  const gl = useThree((s) => s.gl)
  const mesh = useRef<THREE.Mesh>(null!)
  useEffect(() => {
    material.uniforms.uOwned.value = owned ? 1 : 0
    material.uniforms.uDim.value = config.deck.dim
    wake.invalidate()
  }, [owned, material])
  useEffect(() => {
    if (!url) return
    let live = true
    const map = loader.load(url, (t) => {
      if (!live) return
      gl.initTexture(t) // to the graphics card now, not at the moment it is first seen
      material.uniforms.uMap.value = t
      mesh.current.visible = true
      wake.invalidate()
    })
    map.colorSpace = THREE.SRGBColorSpace
    map.anisotropy = 8
    return () => {
      live = false
      map.dispose()
    }
  }, [url, material, gl])
  return <mesh ref={mesh} visible={false} geometry={shape} material={material} position={[slot.x, slot.y, slot.z]} rotation-y={slot.turn} raycast={() => null} />
}
