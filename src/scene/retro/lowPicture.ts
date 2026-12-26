import * as THREE from 'three'
import { config } from '../scene.config'

/** Things on this layer are drawn small and enlarged with hard pixels. The value is for `layers-mask`. */
export const LOW = 1
export const LOW_MASK = 1 << LOW

/**
 * The small picture. It is drawn first; then this quad lays it under the full-size picture, depth
 * included, so sharp things such as signs, splash art and the line-drawn rooms stand correctly
 * in front of it and behind it. It has few colours, mixed with a pattern of dots.
 */
export function makeLowPicture() {
  const depthTexture = new THREE.DepthTexture(1, 1, THREE.UnsignedIntType)
  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthTexture })
  const material = new THREE.ShaderMaterial({
    depthFunc: THREE.AlwaysDepth,
    uniforms: { uPicture: { value: target.texture }, uDepth: { value: depthTexture }, uSize: { value: new THREE.Vector2(1, 1) }, uLow: { value: new THREE.Vector2(1, 1) }, uSteps: { value: 32 } },
    vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: /* glsl */ `
      uniform sampler2D uPicture, uDepth; uniform vec2 uSize, uLow; uniform float uSteps;
      float two(vec2 p) { p = mod(p, 2.0); return p.x * 2.0 + p.y * 3.0 - 4.0 * p.x * p.y; }
      void main() {
        vec2 cell = floor(gl_FragCoord.xy / uSize * uLow), uv = (cell + 0.5) / uLow;
        gl_FragDepth = texture2D(uDepth, uv).r;
        float dots = (4.0 * two(cell) + two(floor(cell * 0.5)) + 0.5) / 16.0;
        vec3 c = pow(max(texture2D(uPicture, uv).rgb, 0.0), vec3(1.0 / 2.2));
        c = floor(c * uSteps + dots) / uSteps;
        gl_FragColor = vec4(pow(c, vec3(2.2)), 1.0);
        #include <colorspace_fragment>
      }`,
  })
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material)
  quad.frustumCulled = false
  quad.renderOrder = -100
  quad.raycast = () => {}
  return {
    quad, low: material.uniforms.uLow.value,
    /** Before anything else: how many pixels it has in a window of this size. */
    fit(size: THREE.Vector2, dpr: number) {
      const u = material.uniforms, c = config.retro
      const pixel = Math.max(1, Math.min(size.y / dpr / c.rows, size.x / dpr / (c.rows * 1.1))) * dpr
      u.uSize.value.copy(size)
      u.uLow.value.set(Math.round(size.x / pixel), Math.round(size.y / pixel))
      u.uSteps.value = c.steps
      if (target.width !== u.uLow.value.x || target.height !== u.uLow.value.y) target.setSize(u.uLow.value.x, u.uLow.value.y)
    },
    draw(gl: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) {
      const before = gl.getRenderTarget()
      camera.layers.set(LOW)
      gl.setRenderTarget(target)
      gl.render(scene, camera)
      camera.layers.set(0)
      gl.setRenderTarget(before)
    },
    dispose() { target.dispose(); material.dispose(); quad.geometry.dispose() },
  }
}
