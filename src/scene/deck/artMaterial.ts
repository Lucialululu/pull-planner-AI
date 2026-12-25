import * as THREE from 'three'
import { outline, type Slot } from './parts'

/** Splash art inside a frame: its own colours when owned, grey and dim when not. Nothing else touches it. */
export function makeArtMaterial(level: { value: number }) {
  return new THREE.ShaderMaterial({
    uniforms: { uMap: { value: null }, uOwned: { value: 0 }, uDim: { value: 0.5 }, /* the pictures of a room dim with the room */ uLevel: level },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 p = modelViewMatrix * vec4(position, 1.0);
        // lines are moved towards the eye; the picture a little more, so it covers the emblem behind it
        p.xyz *= 1.0 - 0.07 / max(length(p.xyz), 0.1);
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap; uniform float uOwned, uDim, uLevel; varying vec2 vUv;
      void main() {
        vec4 t = texture2D(uMap, vUv);
        // on screen values, so the picture has the same tones as on the pages
        vec3 c = pow(t.rgb, vec3(1.0 / 2.2)) * t.a;
        c = mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))) * uDim, c, uOwned) * uLevel;
        gl_FragColor = vec4(pow(c, vec3(2.2)), 1.0);
        #include <colorspace_fragment>
      }`,
  })
}

/** The picture area of a frame, showing the middle of the square art; a wide one shows the upper part, where the face is. */
export function artShape(slot: Slot) {
  const g = new THREE.ShapeGeometry(new THREE.Shape(outline(slot.w, slot.h, slot.cut, 0.075).map(([x, y]) => new THREE.Vector2(x, y))))
  const p = g.getAttribute('position')
  const uv = g.getAttribute('uv')
  const size = Math.max(slot.h * 1.02, slot.w * 1.44)
  const up = slot.w > slot.h ? 0.09 : 0
  for (let i = 0; i < p.count; i++) uv.setXY(i, 0.5 + p.getX(i) / size, 0.5 + (p.getY(i) - slot.h / 2) / size + up)
  return g.translate(0, 0, 0.012)
}
