import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { wake } from '../../state/stage'
import { config } from '../scene.config'
import type { Cone, Sign } from './rooms'

/** `level` is how bright letters are, `on` fills them with ember, `shown` is how much of them is there. */
export type Light = { level: number; on: number; shown: number }

/** The same two fonts as the headings. */
const FONT = '"Display Plain", "Hubot Sans Variable"'
/** Pixels per capital height in the picture the letters are read from. */
const SHARP = 150
const CAPITAL = 0.73 // height of a capital in this font, in ems
/** Room around the letters for their shadow, in ems. */
const ROOM = 0.42

/** The size of one pixel of the letters, in pixels of the window: half of those of the rooms, so that small names stay readable. */
export const letterPixel = { value: 2 }

/**
 * Bold letters on a wall. They are drawn once into a picture and read from it in large pixels:
 * an outline, and a shadow of dots around it that melts into the wall.
 */
function Word({ text, at, turn = 0, size, side = 'middle', roll, light }: Sign & { light: Light }) {
  const { shape, material, texture, canvas } = useMemo(() => {
    const canvas = document.createElement('canvas')
    const texture = new THREE.CanvasTexture(canvas)
    texture.anisotropy = 4
    const material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uMap: { value: texture }, uInk: { value: new THREE.Color() }, uEmber: { value: new THREE.Color() }, uLevel: { value: 0 }, uOn: { value: 0 }, uShown: { value: 1 }, uLift: { value: config.deck.lift }, uCell: letterPixel },
      vertexShader: /* glsl */ `
        uniform float uLift;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec4 p = modelViewMatrix * vec4(position, 1.0);
          p.xyz *= 1.0 - uLift / max(length(p.xyz), 0.1);
          gl_Position = projectionMatrix * p;
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap; uniform vec3 uInk, uEmber; uniform float uLevel, uOn, uShown, uCell; varying vec2 vUv;
        float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
        void main() {
          // everything is decided for the middle of a large pixel
          vec2 cell = floor(gl_FragCoord.xy / uCell), away = (cell + 0.5) * uCell - gl_FragCoord.xy;
          vec2 dx = dFdx(vUv), dy = dFdy(vUv), at = vUv + dx * away.x + dy * away.y;
          dx *= uCell; dy *= uCell;
          #define READ(o) textureGrad(uMap, at + o, dx, dy)
          vec4 here = READ(vec2(0.0));
          float inside = step(0.5, here.r);
          float rim = inside * (1.0 - step(0.5, READ(dx).r) * step(0.5, READ(-dx).r) * step(0.5, READ(dy).r) * step(0.5, READ(-dy).r));
          // the shadow: every second pixel, with a torn edge
          float even = mod(cell.x + cell.y, 2.0);
          float shadow = step(0.34 + 0.3 * hash(cell * 0.5), here.g) * mix(0.42, 0.86, even);
          vec3 c = mix(vec3(0.03, 0.018, 0.016), mix(mix(uInk * 0.86, uEmber, uOn), uInk, rim), inside);
          float a = max(inside, shadow) * uShown;
          if (a < 0.01) discard;
          gl_FragColor = vec4(pow(c * mix(1.0, uLevel, inside), vec3(2.2)), a);
          #include <colorspace_fragment>
        }`,
    })
    return { shape: new THREE.PlaneGeometry(1, 1, 24, 1), material, texture, canvas }
  }, [light])
  const mesh = useMemo(() => new THREE.Mesh(shape, material), [shape, material])
  useEffect(() => {
    let live = true
    const px = SHARP / CAPITAL
    const font = `800 ${px}px ${FONT}`
    const draw = () => {
      const c = canvas.getContext('2d')!
      const style = () => { c.font = font; c.letterSpacing = `${-0.03 * px}px`; if ('fontStretch' in c) c.fontStretch = 'expanded' }
      style()
      const word = c.measureText(text).width, w = Math.ceil(word + px * ROOM * 2), h = Math.ceil(px * (1 + ROOM * 2))
      canvas.width = w
      canvas.height = h
      style()
      // green is the shadow, red the letters
      const x = px * ROOM, y = px * (ROOM + 0.84)
      c.fillStyle = '#000'
      c.fillRect(0, 0, w, h)
      c.globalCompositeOperation = 'lighter'
      c.lineJoin = 'round'
      c.strokeStyle = c.fillStyle = '#0f0'
      c.filter = `blur(${px * 0.05}px)`
      c.lineWidth = px * 0.34
      c.strokeText(text, x, y)
      c.fillText(text, x, y)
      c.filter = 'none'
      c.fillStyle = '#f00'
      c.fillText(text, x, y)
      texture.dispose() // its size changed
      texture.needsUpdate = true
      const k = size / SHARP
      mesh.scale.set(w * k, h * k, 1)
      // letters on a round wall follow it
      if (roll) {
        const p = shape.getAttribute('position')
        for (let i = 0; i < p.count; i++) { const a = ((i % 25) / 24 - 0.5) * w * k / roll; p.setX(i, (Math.sin(a) * roll) / (w * k)); p.setZ(i, (Math.cos(a) - 1) * roll) }
        p.needsUpdate = true
      }
      // `at` is the middle of the capitals, or their left end
      const off = side === 'left' ? (w / 2 - x) * k : 0
      const down = (y - SHARP / 2 - h / 2) * k
      mesh.position.set(at[0] + off * Math.cos(turn), at[1] + down, at[2] - off * Math.sin(turn))
      mesh.rotation.y = turn
      wake.invalidate()
    }
    void document.fonts.load(font, text).catch(() => {}).then(() => live && draw())
    return () => { live = false }
  }, [text, at, turn, size, side, roll, shape, canvas, texture, mesh])
  mesh.raycast = () => {}
  mesh.renderOrder = 6
  mesh.onBeforeRender = () => {
    const u = material.uniforms
    u.uInk.value.setStyle(config.lines.color, THREE.LinearSRGBColorSpace)
    u.uEmber.value.setStyle(config.surface.sign, THREE.LinearSRGBColorSpace)
    u.uLevel.value = light.level
    u.uOn.value = light.on
    u.uShown.value = light.shown
    material.uniformsNeedUpdate = true
  }
  return <primitive object={mesh} />
}

export function Signs({ signs, light }: { signs: Sign[]; light: Light }) {
  return <>{signs.map((s) => <Word key={s.text} {...s} light={light} />)}</>
}

/** The grainy beam under a lamp. */
export function coneShape(c: Cone) {
  return new THREE.CylinderGeometry(c.top, c.foot, c.reach, 48, 16, true).translate(0, -c.reach / 2, 0)
}
