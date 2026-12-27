import * as THREE from 'three'
import { config } from '../scene.config'

const vertexShader = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }'
const pass = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>) => new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms, depthTest: false, depthWrite: false })
/** How many times the bright parts are halved to make them spread. */
const STEPS = 5

/**
 * The rooms are drawn with real light, which goes further than a screen can show.
 * This gathers that picture, lets the brightest parts glow, and brings it back into range.
 */
export function makeFinish() {
  const room = () => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 })
  /** The room we are in, and the next one while the camera is between two. */
  const a = room(), b = room()
  const soft = Array.from({ length: STEPS }, () => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false }))
  const down = pass(/* glsl */ `
    uniform sampler2D tMap; uniform vec2 uStep; uniform float uLeast; varying vec2 vUv;
    vec3 at(vec2 o) { vec3 c = min(texture2D(tMap, vUv + o * uStep).rgb, vec3(12.0)); return uLeast > 0.0 ? c * smoothstep(uLeast, uLeast + 0.06, dot(c, vec3(0.2126, 0.7152, 0.0722))) : c; }
    void main() { gl_FragColor = vec4(at(vec2(0.0)) * 0.5 + (at(vec2(1.0)) + at(vec2(-1.0)) + at(vec2(1.0, -1.0)) + at(vec2(-1.0, 1.0))) * 0.125, 1.0); }`,
    { tMap: { value: null }, uStep: { value: new THREE.Vector2() }, uLeast: { value: 0 } })
  const up = pass(/* glsl */ `
    uniform sampler2D tMap; uniform vec2 uStep; varying vec2 vUv;
    vec3 at(float x, float y) { return texture2D(tMap, vUv + vec2(x, y) * uStep).rgb; }
    void main() { gl_FragColor = vec4(((at(-1.0, 0.0) + at(1.0, 0.0) + at(0.0, -1.0) + at(0.0, 1.0)) * 2.0 + at(-1.0, -1.0) + at(1.0, -1.0) + at(-1.0, 1.0) + at(1.0, 1.0) + at(0.0, 0.0) * 4.0) / 16.0, 1.0); }`,
    { tMap: { value: null }, uStep: { value: new THREE.Vector2() } })
  up.blending = THREE.CustomBlending
  up.blendSrc = up.blendDst = THREE.OneFactor
  up.transparent = true
  const last = pass(/* glsl */ `
    uniform sampler2D tA, tB, tSoft; uniform float uMix, uGlow, uShow; varying vec2 vUv;
    // the Khronos neutral curve: keeps colours as they are and only bends the brightest
    vec3 fit(vec3 c) {
      float x = min(c.r, min(c.g, c.b)), offset = x < 0.08 ? x - 6.25 * x * x : 0.04;
      c -= offset;
      float peak = max(c.r, max(c.g, c.b));
      if (peak < 0.76) return c;
      float top = 1.0 - 0.0576 / (peak - 0.52);
      return mix(c * top / peak, vec3(top), 1.0 - 1.0 / (0.15 * (peak - top) + 1.0));
    }
    void main() {
      vec3 c = texture2D(tA, vUv).rgb;
      if (uMix > 0.0) c = mix(c, texture2D(tB, vUv).rgb, uMix);
      gl_FragColor = vec4(fit((c + texture2D(tSoft, vUv).rgb * uGlow) * uShow), 1.0);
      #include <colorspace_fragment>
    }`,
    { tA: { value: a.texture }, tB: { value: b.texture }, tSoft: { value: soft[0].texture }, uMix: { value: 0 }, uGlow: { value: 1 }, uShow: { value: 1 } })
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), last)
  quad.frustumCulled = false
  const scene = new THREE.Scene().add(quad), camera = new THREE.Camera()
  const run = (gl: THREE.WebGLRenderer, m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null) => { quad.material = m; gl.setRenderTarget(to); gl.render(scene, camera) }

  return {
    a, b,
    /** of the picture, kept here so that nothing new is made for every one */
    size: new THREE.Vector2(),
    fit(size: THREE.Vector2, two: boolean) {
      if (a.width !== size.x || a.height !== size.y) { a.setSize(size.x, size.y); soft.forEach((t, i) => t.setSize(Math.max(1, size.x >> (i + 1)), Math.max(1, size.y >> (i + 1)))) }
      // the second one is large, so it is there only while it is needed
      const w = two ? size.x : 1, h = two ? size.y : 1
      if (b.width !== w || b.height !== h) b.setSize(w, h)
    },
    /** Joins everything into `to`, or onto the screen. */
    draw(gl: THREE.WebGLRenderer, to: THREE.WebGLRenderTarget | null, mix: number, show: number) {
      const clear = gl.autoClear
      gl.autoClear = false
      soft.forEach((t, i) => {
        const from = i ? soft[i - 1] : mix > 0.5 ? b : a
        down.uniforms.tMap.value = from.texture
        down.uniforms.uStep.value.set(1 / from.width, 1 / from.height)
        down.uniforms.uLeast.value = i ? 0 : config.room.glowFrom
        run(gl, down, t)
      })
      for (let i = STEPS - 1; i > 0; i--) {
        up.uniforms.tMap.value = soft[i].texture
        up.uniforms.uStep.value.set(1 / soft[i].width, 1 / soft[i].height)
        run(gl, up, soft[i - 1])
      }
      last.uniforms.uMix.value = mix
      last.uniforms.uGlow.value = config.room.glow
      last.uniforms.uShow.value = show
      run(gl, last, to)
      gl.autoClear = clear
    },
    dispose() { for (const t of [a, b, ...soft]) t.dispose(); for (const m of [down, up, last]) m.dispose() },
  }
}
