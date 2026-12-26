import * as THREE from 'three'
import { config } from '../scene.config'

export type Lamp = { at: [number, number, number]; reach: number; power: number; color?: string }
/** One strong light that throws shadows. It never moves, so its shadows are drawn once. `near`: nothing stands closer to it; `soft`: how wide the edges of its shadows are, as a part of its picture. */
export type Beam = { from: [number, number, number]; to: [number, number, number]; angle: number; power: number; reach: number; color?: string; near?: number; soft?: number }

const LAMPS = 6

/**
 * The dark side of the drawing: what lies between the lines. Nearly black, but
 * each face catches a little of the light in its room, far things sink into a
 * warm haze, and one beam per room throws real shadows.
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
      uBeam: { value: new THREE.Matrix4() },
      uBeamAt: { value: new THREE.Vector4(0, 0, 0, 1) },
      uBeamColor: { value: new THREE.Vector3() },
      uSoft: { value: 0.0036 },
      uShadow: { value: null as THREE.Texture | null },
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
      uniform vec3 uShade, uHaze, uBeamColor;
      uniform float uNear, uFar, uGain, uGrain, uGrainSize, uSoft;
      uniform vec4 uLamp[${LAMPS}], uBeamAt;
      uniform vec3 uLampColor[${LAMPS}];
      uniform mat4 uBeam;
      uniform sampler2D uShadow;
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
        // walls are seen from both sides; the light belongs to the side that is looked at
        float turn = dot(vFace, toEye) < 0.0 ? -1.0 : 1.0;
        vec3 n = normalize(vFace) * turn;
        vec3 m = normalize(vLocalFace) * turn;

        // a soft light from above, and a little more on faces turned to the right
        vec3 c = uShade * (0.62 + 0.34 * n.y + 0.16 * n.x);

        // lamps are fixed to their room, so they are worked out in its own space
        for (int i = 0; i < ${LAMPS}; i++) {
          vec3 d = uLamp[i].xyz - vLocal;
          float l = length(d);
          float near = max(0.0, 1.0 - l / uLamp[i].w);
          c += uLampColor[i] * near * near * (0.18 + 0.82 * max(0.0, dot(m, d / max(l, 0.001))));
        }

        // the beam, with a soft edge to its shadows
        vec4 s = uBeam * vec4(vLocal, 1.0);
        if (s.w > 0.0) {
          vec3 p = s.xyz / s.w;
          vec3 d = uBeamAt.xyz - vLocal;
          float l = length(d);
          float facing = max(0.0, dot(m, d / l));
          float edge = 1.0 - smoothstep(0.72, 1.0, length(p.xy * 2.0 - 1.0));
          if (edge * facing > 0.0 && p.z < 1.0) {
            float a = hash(gl_FragCoord.xy) * 6.283;
            mat2 r = mat2(cos(a), -sin(a), sin(a), cos(a));
            float lit = 0.0;
            for (int i = 0; i < 12; i++) {
              float k = (float(i) + 0.5) / 12.0;
              vec2 o = r * vec2(cos(float(i) * 2.4), sin(float(i) * 2.4)) * sqrt(k) * uSoft;
              lit += step(p.z - 0.0006, texture2D(uShadow, p.xy + o).r);
            }
            c += uBeamColor * edge * facing * lit / 12.0 * max(0.0, 1.0 - l / uBeamAt.w);
          }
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

const screen = (hex: string, power: number) => { const c = new THREE.Color().setStyle(hex, THREE.LinearSRGBColorSpace); return new THREE.Vector3(c.r, c.g, c.b).multiplyScalar(power) }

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

/** Draws once what the beam can see; everything else lies in its shadow. */
export function throwShadows(gl: THREE.WebGLRenderer, m: THREE.ShaderMaterial, beam: Beam, shapes: THREE.BufferGeometry[]) {
  const size = 1536
  const target = new THREE.WebGLRenderTarget(size, size, { depthTexture: new THREE.DepthTexture(size, size, THREE.UnsignedIntType) })
  const eye = new THREE.PerspectiveCamera(beam.angle, 1, beam.near ?? 1.5, beam.reach)
  eye.position.set(...beam.from)
  // straight down needs another idea of what is up
  if (Math.abs(beam.from[0] - beam.to[0]) + Math.abs(beam.from[2] - beam.to[2]) < 0.1) eye.up.set(0, 0, -1)
  eye.lookAt(...beam.to)
  eye.updateMatrixWorld()
  const plain = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, colorWrite: false })
  const scene = new THREE.Scene()
  for (const g of shapes) { const mesh = new THREE.Mesh(g, plain); mesh.frustumCulled = false; scene.add(mesh) }
  const before = gl.getRenderTarget()
  gl.setRenderTarget(target)
  gl.clear()
  gl.render(scene, eye)
  gl.setRenderTarget(before)
  plain.dispose()
  const u = m.uniforms
  u.uShadow.value = target.depthTexture
  u.uBeam.value.makeTranslation(0.5, 0.5, 0.5).scale(new THREE.Vector3(0.5, 0.5, 0.5)).multiply(eye.projectionMatrix).multiply(eye.matrixWorldInverse)
  u.uSoft.value = beam.soft ?? 0.0036
  u.uBeamAt.value.set(...beam.from, beam.reach)
  u.uBeamColor.value.copy(screen(beam.color ?? config.surface.light, beam.power))
  return target
}
