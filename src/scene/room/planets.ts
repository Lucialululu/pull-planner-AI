import * as THREE from 'three'
import type { SpotId } from '../../state/spots'
import { type P } from './kit'

/** Where the planets are, as seen from the control room. */
export const PLANETS = { news: { at: [-6.2, 4.7, -40] as P, r: 2.75 }, leaks: { at: [6.2, 4.7, -40] as P, r: 2.75 } }

const TURN = Math.PI * 2
/** A number between 0 and 1 that is always the same for the same `i`. */
const luck = (i: number) => { const s = Math.sin(i * 91.7) * 43758.5; return s - Math.floor(s) }
/** From 0 at the north pole to 1 at the south pole. */
const latitude = (y: number) => Math.acos(THREE.MathUtils.clamp(y, -1, 1)) / Math.PI

/** Shaded by hand, so that every planet keeps its own sun. */
function makeSkin() {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    vertexColors: true,
    uniforms: { uGain: { value: 1 } },
    vertexShader: 'varying vec3 n, p, c; void main() { c = color; n = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); p = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: /* glsl */ `
      uniform float uGain; varying vec3 n, p, c;
      void main() {
        vec3 e = normalize(cameraPosition - p), m = dot(n, e) < 0.0 ? -n : n;
        float l = max(0.0, dot(m, normalize(vec3(-0.55, 0.6, 0.6))));
        float rim = pow(1.0 - max(0.0, dot(m, e)), 3.0);
        gl_FragColor = vec4((c * (0.05 + l * 1.05) + vec3(1.0, 0.4, 0.15) * rim * l * 0.5) * uGain, 1.0);
      }`,
  })
}
/** Gives every flat piece of a ball one colour. `tone` gets its height from -1 to 1 and its number. */
function paint(g: THREE.BufferGeometry, r: number, tone: (y: number, i: number) => string) {
  const p = g.getAttribute('position'), c: number[] = [], t = new THREE.Color()
  for (let i = 0; i < p.count; i += 3) { t.set(tone((p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3 / r, i / 3)); for (let j = 0; j < 3; j++) c.push(t.r, t.g, t.b) }
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3))
  g.computeVertexNormals()
  return g
}
const flat = (color: string, power = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide })
const ring = (a: number, b: number, n = 96) => new THREE.RingGeometry(a, b, n).rotateX(-Math.PI / 2)

/** A small satellite with two wings and a light. */
function satellite(skin: THREE.Material, size: number) {
  const g = new THREE.Group()
  const add = (w: number, h: number, d: number, x: number, color: string) => { const o = new THREE.Mesh(paint(new THREE.BoxGeometry(w, h, d).toNonIndexed(), 1, () => color), skin); o.position.x = x; g.add(o) }
  add(1, 0.8, 1.3, 0, '#d9d0c3')
  for (const s of [-1, 1]) { add(0.5, 0.12, 0.12, s * 0.7, '#8d7c70'); add(1.7, 0.08, 1.05, s * 1.75, '#7f98ab') }
  const dish = new THREE.Mesh(paint(new THREE.ConeGeometry(0.55, 0.4, 8, 1, true).toNonIndexed(), 1, () => '#e6e0d6'), skin)
  dish.position.y = 0.75
  dish.rotation.x = Math.PI
  g.add(dish, new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.14, 0.06).translate(0, 0.1, 0.68), flat('#ff5f1c', 1.6)))
  g.scale.setScalar(size)
  return g
}

/** The news: bright and whole, with rings and satellites that carry the messages. */
function news(r: number) {
  const g = new THREE.Group(), skin = makeSkin(), ball = new THREE.Group()
  const tones = ['#e6e0d6', '#e6e0d6', '#cbbfb0', '#d9d0c3', '#e2602a', '#c44c1e', '#e6e0d6', '#8d7c70', '#d9d0c3', '#e6e0d6', '#e2602a', '#5b4c45', '#cbbfb0', '#e6e0d6', '#8d7c70', '#d9d0c3']
  const near = (i: number, y: number) => { const t = tones[Math.floor(latitude(y) * 31.9) >> 1]; return luck(i + 7) > 0.86 ? new THREE.Color(t).multiplyScalar(0.86).getStyle() : t }
  ball.add(new THREE.Mesh(paint(new THREE.SphereGeometry(r, 44, 32).toNonIndexed(), r, (y, i) => near(i >> 1, y)), skin))
  const around = new THREE.Group()
  for (const [a, b, color, power] of [[1.38, 1.47, '#c9b7a4', 0.13], [1.485, 1.6, '#c9b7a4', 0.2], [1.64, 1.72, '#a89080', 0.13], [1.735, 1.86, '#a89080', 0.1], [1.91, 1.95, '#ff6426', 0.62]] as const) around.add(new THREE.Mesh(ring(r * a, r * b), flat(color, power)))
  const fleet = [0, 2.3, 4.1].map((start, i) => ({ start, orbit: r * [1.17, 1.25, 1.21][i], pace: [0.09, -0.06, 0.075][i], tilt: [0.5, -0.8, 1.3][i], body: satellite(skin, 0.13) }))
  for (const f of fleet) { const way = new THREE.Group(); way.rotation.set(f.tilt, 0, f.tilt * 0.4); way.add(f.body); g.add(way) }
  g.add(ball, around)
  g.rotation.set(0.32, 0, 0.36)
  return {
    group: g, skin,
    move(t: number) {
      ball.rotation.y = t * 0.03
      for (const f of fleet) { const a = f.start + t * f.pace; f.body.position.set(Math.cos(a) * f.orbit, 0, Math.sin(a) * f.orbit); f.body.rotation.y = -a }
    },
  }
}

/** The leaks: nobody knows whether it is true, so it is torn into slices that do not quite meet, in a haze, on a dashed orbit. */
function leaks(r: number) {
  const g = new THREE.Group(), skin = makeSkin(), N = 26
  const slices = Array.from({ length: N }, (_, i) => {
    const thick = (Math.PI / N) * (luck(i + 4) > 0.8 ? 0.45 : 0.93)
    const o = new THREE.Mesh(paint(new THREE.SphereGeometry(r, 38, 1, 0, TURN, (i / N) * Math.PI, thick).toNonIndexed(), r, (_, j) => (luck(Math.floor(j / 2) + i * 40) > 0.93 ? '#c2502a' : ['#59555a', '#6a666a', '#4a464c', '#7c7674'][Math.floor(luck(i * 3 + 1) * 4)])), skin)
    g.add(o)
    return { o, away: luck(i + 9) > 0.62 ? (luck(i) - 0.5) * r * 0.55 : 0, pace: (luck(i + 20) - 0.5) * 0.09 }
  })
  // pieces that came loose
  const bits = Array.from({ length: 26 }, (_, i) => {
    const o = new THREE.Mesh(paint(new THREE.TetrahedronGeometry(r * (0.018 + luck(i + 50) * 0.045)), r, () => (i % 5 ? '#6a666a' : '#c2502a')), skin)
    g.add(o)
    return { o, a: luck(i + 80) * TURN, far: r * (1.12 + luck(i + 110) * 0.36), high: (luck(i + 140) - 0.5) * r * 1.3 }
  })
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const x = c.getContext('2d')!, haze = x.createRadialGradient(128, 128, 60, 128, 128, 128)
  haze.addColorStop(0, 'rgba(190,120,90,.34)')
  haze.addColorStop(0.5, 'rgba(150,70,45,.16)')
  haze.addColorStop(1, 'rgba(120,40,20,0)')
  x.fillStyle = haze
  x.fillRect(0, 0, 256, 256)
  const cloud = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthWrite: false, opacity: 0.5 }))
  cloud.scale.setScalar(r * 3.7)
  const orbit = new THREE.Group()
  const dash = new THREE.RingGeometry(r * 1.62, r * 1.64, 3, 1, 0, 0.085).rotateX(-Math.PI / 2), pale = flat('#d8cfc4', 0.5)
  for (let i = 0; i < 44; i++) { const o = new THREE.Mesh(dash, pale); o.rotation.y = (i / 44) * TURN; orbit.add(o) }
  orbit.rotation.set(0.3, 0, -0.32)
  g.add(cloud, orbit)
  return {
    group: g, skin,
    move(t: number) {
      for (const s of slices) { s.o.position.x = s.away * (1 + 0.35 * Math.sin(t * 0.35 + s.away * 9)); s.o.rotation.y = t * s.pace }
      for (const b of bits) { const a = b.a + t * 0.025; b.o.position.set(Math.cos(a) * b.far, b.high + Math.sin(t * 0.3 + b.a) * 0.06, Math.sin(a) * b.far); b.o.rotation.set(t * 0.2 + b.a, t * 0.13, 0) }
      orbit.rotation.y = t * 0.02
    },
  }
}

/** The planet behind the telescope. */
export function giant(at: P, r: number) {
  const tones = ['#a8441d', '#7a2c14', '#8f3a1b', '#54200f', '#c25a28', '#6a2712']
  const o = new THREE.Mesh(paint(new THREE.SphereGeometry(r, 34, 26).toNonIndexed(), r, (y, i) => tones[Math.floor(luck(Math.floor(latitude(y) * 13) + (luck(i * 3) > 0.94 ? 1 : 0)) * 6)]), makeSkin())
  o.position.set(...at)
  o.rotation.set(0.3, 0.4, -0.4)
  return { group: o, move(t: number) { o.rotation.y = 0.4 + t * 0.004 } }
}

/** The two planets in the window. Pointing at one makes it brighter and a little larger; on the way to one the other makes room. */
export function makePlanets() {
  const group = new THREE.Group(), both = { news: news(PLANETS.news.r), leaks: leaks(PLANETS.leaks.r) }
  for (const id of ['news', 'leaks'] as const) { both[id].group.position.set(...PLANETS[id].at); group.add(both[id].group) }
  return {
    group,
    update(t: number, awake: Record<SpotId, number>, eye: THREE.Vector3) {
      const out = THREE.MathUtils.smoothstep(-eye.z, 12, 27) * 7
      for (const id of ['news', 'leaks'] as const) {
        both[id].move(t)
        const x = PLANETS[id].at[0]
        both[id].group.position.x = x + (x * eye.x < 0 ? Math.sign(x) * out : 0)
        both[id].group.scale.setScalar(1 + 0.05 * awake[id])
        both[id].skin.uniforms.uGain.value = 1 + 0.28 * awake[id]
      }
    },
  }
}
