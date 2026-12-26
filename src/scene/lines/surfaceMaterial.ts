import * as THREE from 'three'
import { config } from '../scene.config'

export type Lamp = { at: [number, number, number]; reach: number; power: number; color?: string }

const LAMPS = 6

/**
 * The dark side of the drawing: what lies between the lines. Nearly black, but
 * each face catches a little light, and far things sink into a warm haze.
 */
export function makeSurfaceMaterial() {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    // a little further back, so its own lines stay clear
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
    uniforms: {
      uShade: { value: new THREE.Color() },
      uHaze: { value: new THREE.Color() },
      uNear: { value: 1 },
      uFar: { value: 2 },
      uGain: { value: 1 },
      uGrainSize: { value: 1 },
      uGrain: { value: 0 },
      uLamp: { value: Array.from({ length: LAMPS }, () => new THREE.Vector4(0, 0, 0, 1)) },
      uLampColor: { value: Array.from({ length: LAMPS }, () => new THREE.Vector3()) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vAt, vLocal, vFace, vLocalFace;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vAt = w.xyz;
        vLocal = position;
        vFace = mat3(modelMatrix) * normal;
        vLocalFace = normal;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uShade, uHaze;
      uniform float uNear, uFar, uGain, uGrain, uGrainSize;
      uniform vec4 uLamp[${LAMPS}];
      uniform vec3 uLampColor[${LAMPS}];
      varying vec3 vAt, vLocal, vFace, vLocalFace;

      float hash(vec2 p) {
        vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
        q += dot(q, q.yzx + 33.33);
        return fract((q.x + q.y) * q.z);
      }

      void main() {
        vec3 toEye = cameraPosition - vAt;
        float dist = length(toEye);
        toEye /= dist;
        // some faces are seen from both sides; the light belongs to the side that is looked at
        float turn = dot(vFace, toEye) < 0.0 ? -1.0 : 1.0;
        vec3 n = normalize(vFace) * turn;
        vec3 m = normalize(vLocalFace) * turn;

        // a soft light from above, and a little more on faces turned to the right
        vec3 c = uShade * (0.62 + 0.34 * n.y + 0.16 * n.x);

        // lamps are fixed to the ship, so they are worked out in its own space
        for (int i = 0; i < ${LAMPS}; i++) {
          vec3 d = uLamp[i].xyz - vLocal;
          float l = length(d);
          float near = max(0.0, 1.0 - l / uLamp[i].w);
          c += uLampColor[i] * near * near * (0.18 + 0.82 * max(0.0, dot(m, d / max(l, 0.001))));
        }

        c = mix(c, uHaze, smoothstep(uNear, uFar, dist) * 0.8);
        // fine grain: it matches the cosmos and keeps the dark tones from showing steps
        float g = hash(floor(gl_FragCoord.xy / uGrainSize)) + hash(floor(gl_FragCoord.xy / uGrainSize) + 91.7) - 1.0;
        c = c * uGain * (1.0 + g * uGrain) + g * 0.004;
        // tones are chosen as they appear on screen, like those of the lines
        gl_FragColor = vec4(pow(max(c, 0.0), vec3(2.2)), 1.0);
        #include <colorspace_fragment>
      }`,
  })
}

/** A colour as it appears on screen, as light of some strength. */
export const screen = (hex: string, power: number) => { const c = new THREE.Color().setStyle(hex, THREE.LinearSRGBColorSpace); return new THREE.Vector3(c.r, c.g, c.b).multiplyScalar(power) }

export function setLamps(m: THREE.ShaderMaterial, lamps: Lamp[]) {
  lamps.slice(0, m.uniforms.uLamp.value.length).forEach((l, i) => {
    m.uniforms.uLamp.value[i].set(...l.at, l.reach)
    m.uniforms.uLampColor.value[i].copy(screen(l.color ?? config.surface.light, l.power))
  })
}

export function syncSurface(m: THREE.ShaderMaterial, near: number, far: number, gain: number, dpr: number) {
  const c = config.surface, u = m.uniforms
  u.uShade.value.setStyle(c.shade, THREE.LinearSRGBColorSpace)
  u.uHaze.value.setStyle(c.haze, THREE.LinearSRGBColorSpace)
  u.uNear.value = near
  u.uFar.value = far
  u.uGain.value = gain
  u.uGrain.value = c.grain
  u.uGrainSize.value = Math.max(1, Math.round(config.cosmos.grainSize * dpr))
}
