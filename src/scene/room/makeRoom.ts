import * as THREE from 'three'
import type { SpotId } from '../../state/spots'
import { makeLineMaterial } from '../lines/lineMaterial'
import { config } from '../scene.config'
import { LIGHTS, shapeOf, SKINS, type Kit, type Light, type Skin } from './kit'
import { makeScreen, paintNext } from './screens'

/** Nothing here can be clicked; see Deck for the places that can. */
const silent = <T extends THREE.Object3D>(o: T) => { o.raycast = () => {}; return o }

/** The lines of all materials in one go. */
function joinLines(all: THREE.InstancedBufferGeometry[]) {
  const g = new THREE.InstancedBufferGeometry()
  g.setAttribute('position', all[0].getAttribute('position'))
  g.setIndex(all[0].getIndex())
  for (const name of ['aStart', 'aEnd', 'aN1', 'aN2', 'aStyle']) {
    const parts = all.map((l) => l.getAttribute(name).array as Float32Array), out = new Float32Array(parts.reduce((n, p) => n + p.length, 0))
    let at = 0
    for (const p of parts) { out.set(p, at); at += p.length }
    g.setAttribute(name, new THREE.InstancedBufferAttribute(out, name === 'aStyle' ? 2 : 3))
  }
  g.instanceCount = all.reduce((n, l) => n + l.instanceCount, 0)
  return g
}

/** Turns what a Kit has built into things that can be drawn, with their lamps. */
export function makeRoom(kit: Kit, env: THREE.Texture) {
  const { skins, glows, slots, lamps } = kit.build(), group = new THREE.Group(), c = config.room
  for (const [name, { fill }] of Object.entries(skins)) {
    if (!fill.getAttribute('position').count) continue
    const material = new THREE.MeshStandardMaterial({ ...SKINS[name as Skin], envMap: env, envMapIntensity: c.env, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 })
    const o = silent(new THREE.Mesh(fill, material))
    o.castShadow = o.receiveShadow = true
    group.add(o)
  }
  const lines = makeLineMaterial(), drawn = silent(new THREE.Mesh(joinLines(Object.values(skins).map((s) => s.lines)), lines))
  drawn.frustumCulled = false
  drawn.renderOrder = 10
  group.add(drawn)

  // everything that can light up with the place it belongs to
  const lively: { spot: SpotId; set: (on: number) => void }[] = []
  for (const [key, g] of Object.entries(glows)) {
    const [name, spot] = key.split(' ') as [Light, SpotId?], [hex, power] = LIGHTS[name], color = new THREE.Color(hex).multiplyScalar(power), rim = name === 'rim'
    const material = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: rim, depthWrite: !rim })
    const o = silent(new THREE.Mesh(g, material))
    group.add(o)
    if (spot) lively.push({ spot, set: rim ? (on) => { o.visible = on > 0.01; material.opacity = on } : (on) => material.color.copy(color).multiplyScalar(1 + 0.5 * on) })
  }
  const screens = slots.map((slot) => {
    const screen = makeScreen(slot, c.sharp), g = new THREE.ShapeGeometry(shapeOf(slot.outline))
    g.computeBoundingBox()
    const { min, max } = g.boundingBox!, p = g.getAttribute('position'), uv = g.getAttribute('uv')
    for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) - min.x) / (max.x - min.x), (p.getY(i) - min.y) / (max.y - min.y))
    const material = new THREE.MeshBasicMaterial({ map: screen.map }), o = silent(new THREE.Mesh(g, material))
    o.applyMatrix4(slot.m)
    group.add(o)
    material.color.setScalar(c.screens)
    if (slot.spot) lively.push({ spot: slot.spot, set: (on) => material.color.setScalar(c.screens * (1 + 0.2 * on)) })
    return screen
  })
  for (const l of lamps) {
    const o = l.kind === 'point' ? new THREE.PointLight(l.color, l.power, l.reach, 1.6) : new THREE.SpotLight(l.color, l.power, l.reach + 8, l.angle, 0.9, 1.7)
    o.position.copy(l.at)
    if (o instanceof THREE.SpotLight) {
      o.castShadow = true
      o.shadow.mapSize.set(2048, 2048)
      o.shadow.radius = 5
      o.shadow.bias = -0.0008
      o.shadow.normalBias = 0.03
      o.target.position.copy(l.to!)
      group.add(o.target)
    }
    group.add(o)
    if (l.spot) lively.push({ spot: l.spot, set: (on) => { o.intensity = l.power * (1 + 0.7 * on) } })
  }
  const key = new THREE.DirectionalLight('#dfe8f2', 0.8)
  key.position.set(-3, 8, 12)
  group.add(new THREE.HemisphereLight('#cdd6e0', '#1d1b1c', 1), key, key.target)

  return {
    group, lines, slots, screens,
    segments: drawn.geometry.instanceCount,
    wake(awake: Record<SpotId, number>) { for (const l of lively) l.set(awake[l.spot]) },
    /** Lets the screens move on; `seen` picks the ones that are worth it. */
    play(t: number, seen: (spot: SpotId | null) => boolean) { paintNext(screens.filter((_, i) => seen(slots[i].spot)), t) },
  }
}
export type Room = ReturnType<typeof makeRoom>
