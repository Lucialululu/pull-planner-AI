import * as THREE from 'three'
import { screen } from '../lines/surfaceMaterial'
import { config } from '../scene.config'
import { DENSITY, SKINS, skinStack } from './skins'

/** One strong light per room that throws shadows. It never moves, so its shadows are drawn once. `near`: nothing stands closer to it. */
export type Beam = { from: [number, number, number]; to: [number, number, number]; angle: number; power: number; reach: number; color?: string; near?: number }

const LAMPS = 9

/**
 * The surface of a low-poly room, in the manner of the first PlayStation: flat faces, small
 * hard-edged textures, and corners that jump from pixel to pixel. Its lamps are set with `setLamps`,
 * its beam with `throwShadows`; both are measured inside the room.
 */
export function makeRetroMaterial(room: THREE.Matrix4) {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: {
      uHaze: { value: new THREE.Color() },
      uNear: { value: 1 },
      uFar: { value: 2 },
      uGain: { value: 1 },
      uLamp: { value: Array.from({ length: LAMPS }, () => new THREE.Vector4(0, 0, 0, 1)) },
      uLampColor: { value: Array.from({ length: LAMPS }, () => new THREE.Vector3()) },
      uBeam: { value: new THREE.Matrix4() },
      uBeamAt: { value: new THREE.Vector4(0, 0, 0, 1) },
      uBeamColor: { value: new THREE.Vector3() },
      uShadow: { value: null as THREE.Texture | null },
      uSkins: { value: skinStack() },
      uDensity: { value: SKINS.map((s) => DENSITY[s]) },
      /** half the size of the small picture; corners settle on its pixels */
      uSnap: { value: new THREE.Vector2() },
      uAmbient: { value: 1 },
      /** from the building into the room, where its lamps, beam and textures are measured */
      uRoom: { value: room.clone().invert() },
    },
    vertexShader: /* glsl */ `
      attribute vec4 aPaint;
      uniform vec2 uSnap;
      uniform mat4 uRoom;
      varying vec3 vAt, vFace;
      flat varying vec4 vPaint;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vAt = (uRoom * w).xyz;
        vFace = mat3(uRoom) * mat3(modelMatrix) * normal;
        vPaint = aPaint;
        vec4 p = viewMatrix * w;
        // what lies on something else comes a little closer, without moving on screen
        if (fract(aPaint.x) > 0.25) p.xyz *= 1.0 - 0.4 / max(length(p.xyz), 1.0);
        gl_Position = projectionMatrix * p;
        if (uSnap.x > 0.0 && gl_Position.w > 0.5) gl_Position.xy = floor(gl_Position.xy / gl_Position.w * uSnap + 0.5) / uSnap * gl_Position.w;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uHaze, uBeamColor;
      uniform float uNear, uFar, uGain, uAmbient;
      uniform vec4 uLamp[${LAMPS}], uBeamAt;
      uniform vec3 uLampColor[${LAMPS}];
      uniform mat4 uBeam, uRoom;
      uniform sampler2D uShadow;
      uniform sampler2DArray uSkins;
      uniform float uDensity[${SKINS.length}];
      varying vec3 vAt, vFace;
      flat varying vec4 vPaint;

      void main() {
        vec3 toEye = (uRoom * vec4(cameraPosition, 1.0)).xyz - vAt;
        float dist = length(toEye);
        toEye /= dist;
        vec3 n = normalize(vFace) * (dot(vFace, toEye) < 0.0 ? -1.0 : 1.0);

        int skin = int(vPaint.x);
        // textures lie flat on floors and stand upright on everything else
        vec2 at = abs(n.y) > 0.7 ? vAt.xz : vec2(dot(vAt, normalize(vec3(n.z, 0.0, -n.x))), vAt.y);
        vec3 c = vPaint.yzw * texture(uSkins, vec3(at * uDensity[skin] / 64.0, float(skin))).r * 1.5;

        // every direction has its own brightness, so the faces of a shape read without lines
        vec3 light = uAmbient * vec3(1.0, 0.86, 0.82) * (0.34 + 0.2 * n.y + 0.12 * n.z - 0.1 * n.x);
        for (int i = 0; i < ${LAMPS}; i++) {
          vec3 d = uLamp[i].xyz - vAt;
          float l = length(d);
          float near = max(0.0, 1.0 - l / uLamp[i].w);
          light += uLampColor[i] * near * near * (0.25 + 0.75 * max(0.0, dot(n, d / max(l, 0.001))));
        }
        vec4 s = uBeam * vec4(vAt + n * 0.05, 1.0);
        if (s.w > 0.0) {
          vec3 p = s.xyz / s.w;
          vec3 d = uBeamAt.xyz - vAt;
          float l = length(d);
          float edge = 1.0 - smoothstep(0.72, 1.0, length(p.xy * 2.0 - 1.0));
          if (edge > 0.0 && p.z < 1.0) light += uBeamColor * edge * max(0.0, dot(n, d / l)) * step(p.z - 0.0006, texture2D(uShadow, p.xy).r) * max(0.0, 1.0 - l / uBeamAt.w);
        }
        c *= skin == ${SKINS.indexOf('light')} ? vec3(1.0) : light;
        c = mix(c, uHaze, smoothstep(uNear, uFar, dist) * 0.45);
        gl_FragColor = vec4(pow(max(c * uGain, 0.0), vec3(2.2)), 1.0);
        #include <colorspace_fragment>
      }`,
  })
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
  u.uBeamAt.value.set(...beam.from, beam.reach)
  u.uBeamColor.value.copy(screen(beam.color ?? config.surface.light, beam.power))
  return target
}
