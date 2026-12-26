import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { wake } from '../../state/stage'
import { config } from '../scene.config'
import type { Cone, Sign } from './rooms'

/** `level` is how bright letters are, `on` turns them from ink to ember, `shown` is how much of them is there. */
export type Light = { level: number; on: number; shown: number; /** how far letters stand clear of their wall */ lift?: number }

/** The same two fonts as the headings. */
const FONT = '"Display Plain", "Hubot Sans Variable"'
/** Pixels per capital height, enough for a sharp edge close by. */
const SHARP = 150
const CAPITAL = 0.73 // height of a capital in this font, in ems

/** Bold letters on a wall, drawn once into a picture. */
function Word({ text, at, turn = 0, size, side = 'middle', roll, light }: Sign & { light: Light }) {
  const { shape, material, texture, canvas } = useMemo(() => {
    const canvas = document.createElement('canvas')
    const texture = new THREE.CanvasTexture(canvas)
    texture.anisotropy = 8
    const material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uMap: { value: texture }, uInk: { value: new THREE.Color() }, uEmber: { value: new THREE.Color() }, uLevel: { value: 0 }, uOn: { value: 0 }, uShown: { value: 1 }, uLift: { value: light.lift ?? 0.03 } },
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
        uniform sampler2D uMap; uniform vec3 uInk, uEmber; uniform float uLevel, uOn, uShown; varying vec2 vUv;
        void main() {
          float a = texture2D(uMap, vUv).a * uShown;
          if (a < 0.01) discard;
          gl_FragColor = vec4(pow(mix(uInk, uEmber, uOn) * uLevel, vec3(2.2)), a);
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
      const w = Math.ceil(c.measureText(text).width + px * 0.1), h = Math.ceil(px * 1.1)
      canvas.width = w
      canvas.height = h
      style()
      c.fillStyle = '#fff'
      c.fillText(text, px * 0.05, px * 0.84)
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
      const off = side === 'left' ? (w / 2) * k : 0
      const down = (px * 0.84 - SHARP / 2 - h / 2) * k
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
