import * as THREE from 'three'
import { Reflector } from 'three/examples/jsm/objects/Reflector.js'

/** A dark, polished, round floor that mirrors the room softly. `mirror` draws what it reflects. */
export function makeFloor(r: number, env: THREE.Texture, envPower: number) {
  const floor = new Reflector(new THREE.CircleGeometry(r, 48), { textureWidth: 768, textureHeight: 480, multisample: 0 })
  const target = floor.getRenderTarget()
  target.texture.generateMipmaps = true
  target.texture.minFilter = THREE.LinearMipmapLinearFilter
  const place = (floor.material as THREE.ShaderMaterial).uniforms.textureMatrix
  const m = new THREE.MeshStandardMaterial({ color: '#1d1c1d', roughness: 0.55, metalness: 0.2, envMap: env, envMapIntensity: envPower })
  m.onBeforeCompile = (s) => {
    s.uniforms.tMirror = { value: target.texture }
    s.uniforms.uPlace = place
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nuniform mat4 uPlace; varying vec4 vMirror; varying vec2 vAt;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMirror = uPlace * vec4(position, 1.0); vAt = position.xy;')
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D tMirror; varying vec4 vMirror; varying vec2 vAt;')
      .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
        // seams between square plates
        vec2 q = abs(fract(vec2(vAt.x / 2.4 + 0.5, vAt.y / 2.4)) - 0.5) * 2.4, fw = fwidth(vAt);
        float seam = max(1.0 - smoothstep(0.012, 0.012 + fw.x * 1.5, 1.2 - q.x), 1.0 - smoothstep(0.012, 0.012 + fw.y * 1.5, 1.2 - q.y));
        diffuseColor.rgb *= 1.0 - 0.6 * seam;`)
      .replace('#include <emissivemap_fragment>', /* glsl */ `#include <emissivemap_fragment>
        vec2 at = vMirror.xy / vMirror.w; vec3 seen = vec3(0.0); float sum = 0.0;
        for (int i = -2; i <= 2; i++) for (int j = -2; j <= 2; j++) { float w = exp(-float(i * i + j * j) * 0.3); seen += textureLod(tMirror, at + vec2(float(i), float(j) * 1.7) * 0.0022, 1.8).rgb * w; sum += w; }
        float slant = 0.1 + 0.9 * pow(1.0 - max(0.0, dot(normalize(vViewPosition), normal)), 3.0);
        totalEmissiveRadiance += min(seen / sum, vec3(3.0)) * (0.12 + 0.5 * slant) * (1.0 - 0.7 * seam);`)
  }
  const draw = floor.onBeforeRender.bind(floor)
  floor.onBeforeRender = () => {}
  floor.material = m
  floor.rotation.x = -Math.PI / 2
  floor.receiveShadow = true
  floor.raycast = () => {}
  return {
    mesh: floor,
    mirror(gl: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) { (draw as (gl: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) => void)(gl, scene, camera) },
  }
}
